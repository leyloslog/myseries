#!/usr/bin/env bash
# 아이폰 시뮬레이터의 사진 앱에 앨범이 실제로 만들어지고 동영상이 열리는지 확인한다(맥에서만 돈다).
# ML Kit은 시뮬레이터에서 돌지 않아, 앨범을 만들고 동영상을 여는 코드(AlbumWriter.swift, VideoFile.swift)만 작은 앱에 넣어 돌린다.
set -euo pipefail
cd "$(dirname "$0")/.."
id=com.soyellll.albumscheck
app=build/ios_check/Check.app
rm -rf build/ios_check && mkdir -p "$app"

cat >build/ios_check/main.swift <<'SWIFT'
import AVFoundation
import Photos
import UIKit

/// 마지막 말이 화면에 다 나간 뒤에 끝낸다.
func finish(_ code: Int32) -> Never {
  Thread.sleep(forTimeInterval: 1)
  exit(code)
}
func check(_ ok: Bool, _ what: String) {
  print(ok ? "확인: \(what)" : "실패: \(what)")
  if !ok { finish(1) }
}
func albums() -> [String: Int] {
  var out: [String: Int] = [:]
  guard let folder = AlbumWriter.findFolder() else { return out }
  PHCollection.fetchCollections(in: folder, options: nil).enumerateObjects { c, _, _ in
    let album = c as! PHAssetCollection
    out[album.localizedTitle!] = PHAsset.fetchAssets(in: album, options: nil).count
  }
  return out
}
setbuf(stdout, nil)
func play() {
  // 앱과 똑같이 글자로 된 주소만 넘겨받아 재생해 본다.
  var clips = PHAsset.fetchAssets(with: .video, options: nil)
  for _ in 0..<60 where clips.count < 1 {
    Thread.sleep(forTimeInterval: 1)
    clips = PHAsset.fetchAssets(with: .video, options: nil)
  }
  check(clips.count > 0, "동영상 \(clips.count)개")
  let opened = DispatchSemaphore(value: 0)
  var address: String?, player: AVPlayer?
  DispatchQueue.main.async {
    VideoFile.open(clips.firstObject!.localIdentifier) { address = $0; opened.signal() }
  }
  check(opened.wait(timeout: .now() + 60) == .success && address != nil, "동영상 주소 \(address ?? "없음")")
  DispatchQueue.main.async {
    player = AVPlayer(url: URL(string: address!)!)
    player!.isMuted = true
    player!.play()
  }
  var at = 0.0
  for _ in 0..<60 where at < 1 {
    Thread.sleep(forTimeInterval: 0.5)
    at = DispatchQueue.main.sync { player!.currentTime().seconds }
  }
  let item = DispatchQueue.main.sync { player!.currentItem! }
  check(at >= 1, "동영상이 \(at)초까지 재생됨 \(item.status.rawValue) \(String(describing: item.error))")
  DispatchQueue.main.sync { VideoFile.close() }
  let missing = DispatchSemaphore(value: 0)
  var none: String? = "?"
  DispatchQueue.main.async { VideoFile.open("없는 사진") { none = $0; missing.signal() } }
  check(missing.wait(timeout: .now() + 10) == .success && none == nil, "없는 동영상은 열지 않음")
  print("통과")
  finish(0)
}
func run() {
 do {
  // 권한은 스크립트가 미리 허용해 둔다. 요청해야 그 값이 앱에 전해진다.
  let asked = DispatchSemaphore(value: 0)
  PHPhotoLibrary.requestAuthorization(for: .readWrite) { _ in asked.signal() }
  if asked.wait(timeout: .now() + 60) == .timedOut {
    print("권한 대답 없음(허용 창이 떠 있음)")
    finish(2)
  }
  print("사진 권한: \(PHPhotoLibrary.authorizationStatus(for: .readWrite).rawValue) (3이면 허용)")
  var all = PHAsset.fetchAssets(with: nil)
  // 넣은 사진이 보관함에 나타나기까지 시간이 걸린다.
  for _ in 0..<60 where all.count < 4 {
    Thread.sleep(forTimeInterval: 1)
    all = PHAsset.fetchAssets(with: nil)
  }
  // 앨범은 한 번, 동영상은 여러 번 확인한다.
  if CommandLine.arguments.contains("video") { return play() }
  let before = all.count
  check(before >= 4, "사진 \(before)장")
  let ids = (0..<4).map { all.object(at: $0).localIdentifier }
  check(try AlbumWriter.write([("27나고야", Array(ids[0..<3])), ("카페", Array(ids[2..<4]))]).count == 4, "네 장을 넣음")
  check(albums() == ["27나고야": 3, "카페": 2], "폴더 안에 앨범 두 개, 한 장은 양쪽에")
  check(try AlbumWriter.write([("27나고야", ids)]).count == 4, "다시 만들기")
  check(albums() == ["27나고야": 4, "카페": 2], "같은 앨범에 빠진 사진만 더해짐")
  check(PHAsset.fetchAssets(with: nil).count == before, "사진이 복사되거나 지워지지 않음")

  print("통과")
  finish(0)
 } catch {
  print("실패: \(error)")
  exit(1)
 }
}

// 사진 권한은 화면을 가진 앱으로 떠 있어야 받을 수 있다.
class Delegate: UIResponder, UIApplicationDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    DispatchQueue.global().async { run() }
    return true
  }
}
UIApplicationMain(CommandLine.argc, CommandLine.unsafeArgv, nil, NSStringFromClass(Delegate.self))
SWIFT
cat >"$app/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>$id</string>
<key>CFBundleExecutable</key><string>Check</string>
<key>CFBundleName</key><string>Check</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
<key>CFBundleVersion</key><string>1</string>
<key>MinimumOSVersion</key><string>16.0</string>
<key>NSPhotoLibraryUsageDescription</key><string>검사</string>
</dict></plist>
PLIST
xcrun --sdk iphonesimulator swiftc -target "$(uname -m)-apple-ios16.0-simulator" \
  ios/Runner/AlbumWriter.swift ios/Runner/VideoFile.swift build/ios_check/main.swift -o "$app/Check"
codesign -s - "$app"

phone=$(xcrun simctl list devices available | grep -m1 'iPhone' | grep -oE '[0-9A-F-]{36}')
xcrun simctl boot "$phone" || true
xcrun simctl bootstatus "$phone" -b >/dev/null
xcrun simctl addmedia "$phone" test/fixtures/{cat,coffee,bike,rocket}.jpg test/fixtures/clip.mp4
xcrun simctl install "$phone" "$app"
xcrun simctl privacy "$phone" grant photos "$id"
tcc="$HOME/Library/Developer/CoreSimulator/Devices/$phone/data/Library/TCC/TCC.db"
xcrun simctl list devices booted
sqlite3 -header "$tcc" "select service, client, client_type, auth_value, auth_reason, auth_version, length(csreq) from access where client = '$id'" || true

# simctl이 적는 사진 권한은 예전 형식이라 새 iOS가 다시 묻는다. '모든 사진 허용' 형식으로 고친다.
xcrun simctl shutdown "$phone"
sqlite3 "$tcc" "update access set auth_value = 2, auth_version = 2, csreq = null where client = '$id'"
xcrun simctl boot "$phone"
xcrun simctl bootstatus "$phone" -b >/dev/null

# 동영상은 어쩌다 한 번만 실패하는 문제도 잡으려고 여러 번 재생한다.
failed=
for mode in albums video video video video video video video video; do
  # 켠 직후에는 앱 등록이 덜 끝나 열리지 않을 때가 있다. 열리지 않은 때만 다시 해 본다.
  for _ in 1 2 3 4 5 6; do
    xcrun simctl launch --console-pty "$phone" "$id" "$mode" | tee build/ios_check/out.txt || true
    grep -qE '사진 권한|대답 없음|실패' build/ios_check/out.txt && break
    sleep 15
  done
  grep -q '^통과' build/ios_check/out.txt || failed+=" $mode"
done
if [[ -n "${failed:-}" ]]; then
  echo "실패한 것:$failed"
  # 앱이 말없이 꺼졌으면 맥이 남긴 충돌 기록에서 이유와 자리를 보여 준다.
  sleep 20
  for f in ~/Library/Logs/DiagnosticReports/Check*.ips; do
    [[ -f "$f" ]] || continue
    echo "충돌 기록 $f"
    tail -n +2 "$f" | jq -c '.exception, .termination, .asi, (.usedImages as $im | .threads[] | select(.triggered) | .frames[:30][] | [$im[.imageIndex].name, .symbol, .sourceLine])' || head -c 6000 "$f"
  done
  exit 1
fi

import Photos

/// 사진 앱에 있는 동영상 파일의 주소. 복사하지 않아 큰 동영상도 바로 열리고 저장 공간을 쓰지 않는다.
enum VideoFile {
  private static var request: PHImageRequestID?
  /// 이것을 들고 있는 동안만 파일을 읽을 수 있다.
  private static var held: AVAsset?

  /// 바로 읽을 수 있는 파일이 없으면(슬로 모션처럼 여러 조각을 이은 동영상) nil. 메인 스레드에서 부른다.
  static func open(_ id: String, then: @escaping (String?) -> Void) {
    close()
    guard let asset = PHAsset.fetchAssets(withLocalIdentifiers: [id], options: nil).firstObject else {
      return then(nil)
    }
    let options = PHVideoRequestOptions()
    options.isNetworkAccessAllowed = true
    options.deliveryMode = .highQualityFormat
    var mine: PHImageRequestID?
    mine = PHImageManager.default().requestAVAsset(forVideo: asset, options: options) { found, _, _ in
      DispatchQueue.main.async {
        // 받는 사이에 다른 동영상을 열었거나 닫았으면 붙들지 않는다.
        guard request == mine, let file = found as? AVURLAsset, file.url.isFileURL,
          FileManager.default.isReadableFile(atPath: file.url.path)
        else { return then(nil) }
        held = file
        then(file.url.absoluteString)
      }
    }
    request = mine
  }

  static func close() {
    if let request { PHImageManager.default().cancelImageRequest(request) }
    request = nil
    held = nil
  }
}

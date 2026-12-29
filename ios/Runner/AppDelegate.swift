import Flutter
import UIKit
import Vision

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    BackgroundScan.shared.register()
    NewPhotos.register()
    keepPrivateFolderOffBackup()
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  /// 읽은 글자와 찍은 곳이 담긴 폴더는 iCloud 백업에 올리지 않는다(store.dart).
  private func keepPrivateFolderOffBackup() {
    let files = FileManager.default
    guard
      var folder = files.urls(for: .applicationSupportDirectory, in: .userDomainMask).first?
        .appendingPathComponent("private", isDirectory: true)
    else { return }
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    do {
      try files.createDirectory(at: folder, withIntermediateDirectories: true)
      try folder.setResourceValues(values)
    } catch {
      NSLog("백업 제외 실패: \(error)")
    }
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)

    guard let registrar = engineBridge.pluginRegistry.registrar(forPlugin: "PhotoTidyVision")
    else { return }
    let channel = FlutterMethodChannel(
      name: "photo_tidy/vision", binaryMessenger: registrar.messenger())
    channel.setMethodCallHandler { call, result in
      guard call.method == "recognizeText",
        let values = call.arguments as? [String: Any],
        let data = (values["image"] as? FlutterStandardTypedData)?.data,
        let language = values["language"] as? String
      else {
        result(FlutterMethodNotImplemented)
        return
      }
      DispatchQueue.global(qos: .userInitiated).async {
        let answer: Any
        do {
          answer = try AppDelegate.recognizeText(in: data, language: language)
        } catch {
          // 글자가 없는 것과 구별해야 다음에 다시 읽는다(앱을 나가 있는 동안 막히는 일이 있다).
          answer = FlutterError(code: "vision", message: error.localizedDescription, details: nil)
        }
        DispatchQueue.main.async { result(answer) }
      }
    }

    FlutterMethodChannel(name: "photo_tidy/background", binaryMessenger: registrar.messenger())
      .setMethodCallHandler { call, result in
        let values = call.arguments as? [String: Any]
        let done = values?["done"] as? Int ?? 0, total = values?["total"] as? Int ?? 0
        switch call.method {
        case "start": BackgroundScan.shared.start(done: done, total: total)
        case "progress": BackgroundScan.shared.update(done: done, total: total)
        case "finish": BackgroundScan.shared.finish()
        default: return result(FlutterMethodNotImplemented)
        }
        result(nil)
      }

    FlutterMethodChannel(name: "photo_tidy/reminder", binaryMessenger: registrar.messenger())
      .setMethodCallHandler { call, result in
        guard call.method == "set", let values = call.arguments as? [String: Any] else {
          return result(FlutterMethodNotImplemented)
        }
        NewPhotos.set(
          on: values["on"] as? Bool ?? false,
          since: (values["since"] as? NSNumber)?.doubleValue ?? 0,
          atLeast: values["atLeast"] as? Int ?? 50)
        result(nil)
      }

    FlutterMethodChannel(name: "photo_tidy/video", binaryMessenger: registrar.messenger())
      .setMethodCallHandler { call, result in
        switch call.method {
        case "open": VideoFile.open(call.arguments as? String ?? "") { result($0) }
        case "close":
          VideoFile.close()
          result(nil)
        default: result(FlutterMethodNotImplemented)
        }
      }

    FlutterMethodChannel(name: "photo_tidy/albums", binaryMessenger: registrar.messenger())
      .setMethodCallHandler { call, result in
        guard call.method == "make", let values = call.arguments as? [String: Any],
          let list = values["albums"] as? [[String: Any]],
          let folder = values["folder"] as? String
        else {
          return result(FlutterMethodNotImplemented)
        }
        AlbumWriter.folderName = folder
        AlbumWriter.folderNames = [folder] + (values["folders"] as? [String] ?? [])
        let albums = list.compactMap { a -> (name: String, ids: [String])? in
          guard let name = a["name"] as? String, let ids = a["ids"] as? [String] else { return nil }
          return (name, ids)
        }
        DispatchQueue.global(qos: .userInitiated).async {
          do {
            let placed = try AlbumWriter.write(albums)
            DispatchQueue.main.async { result(placed) }
          } catch {
            DispatchQueue.main.async {
              result(FlutterError(code: "albums", message: error.localizedDescription, details: nil))
            }
          }
        }
      }
  }

  /// ML Kit의 iOS 플러그인은 로마자만 읽어 Apple Vision(iOS 16부터 한국어·일본어·중국어 지원)을 쓴다.
  private static func recognizeText(in data: Data, language: String) throws -> String {
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.recognitionLanguages = language == "en-US" ? [language] : [language, "en-US"]
    request.usesLanguageCorrection = false
    try VNImageRequestHandler(data: data, options: [:]).perform([request])
    return (request.results ?? [])
      .compactMap { $0.topCandidates(1).first?.string }
      .joined(separator: "\n")
  }
}

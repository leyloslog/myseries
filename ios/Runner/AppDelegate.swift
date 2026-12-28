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
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)

    guard let registrar = engineBridge.pluginRegistry.registrar(forPlugin: "PhotoTidyVision")
    else { return }
    let channel = FlutterMethodChannel(
      name: "photo_tidy/vision", binaryMessenger: registrar.messenger())
    channel.setMethodCallHandler { call, result in
      guard call.method == "recognizeText",
        let data = (call.arguments as? FlutterStandardTypedData)?.data
      else {
        result(FlutterMethodNotImplemented)
        return
      }
      DispatchQueue.global(qos: .userInitiated).async {
        let text = AppDelegate.recognizeText(in: data)
        DispatchQueue.main.async { result(text) }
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

    FlutterMethodChannel(name: "photo_tidy/albums", binaryMessenger: registrar.messenger())
      .setMethodCallHandler { call, result in
        guard call.method == "make", let list = call.arguments as? [[String: Any]] else {
          return result(FlutterMethodNotImplemented)
        }
        let albums = list.compactMap { a -> (name: String, ids: [String])? in
          guard let name = a["name"] as? String, let ids = a["ids"] as? [String] else { return nil }
          return (name, ids)
        }
        DispatchQueue.global(qos: .userInitiated).async {
          do {
            let n = try AlbumWriter.write(albums)
            DispatchQueue.main.async { result(n) }
          } catch {
            DispatchQueue.main.async {
              result(FlutterError(code: "albums", message: error.localizedDescription, details: nil))
            }
          }
        }
      }
  }

  /// ML Kit의 iOS 플러그인은 한글을 읽지 못해 Apple Vision(iOS 16부터 한글 지원)을 쓴다.
  private static func recognizeText(in data: Data) -> String {
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.recognitionLanguages = ["ko-KR", "en-US"]
    request.usesLanguageCorrection = false
    do {
      try VNImageRequestHandler(data: data, options: [:]).perform([request])
    } catch {
      return ""
    }
    return (request.results ?? [])
      .compactMap { $0.topCandidates(1).first?.string }
      .joined(separator: "\n")
  }
}

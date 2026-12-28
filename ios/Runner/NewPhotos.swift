import BackgroundTasks
import Photos
import UserNotifications

/// 하루에 한 번쯤, 마지막 정리 뒤에 생긴 사진을 세어 많이 쌓였으면 한 번만 알린다.
/// 언제 세는지는 iOS가 정하므로 정확한 시각은 약속하지 못한다. 사진은 열지 않는다.
enum NewPhotos {
  private static let task = "com.soyellll.photoTidy.check"
  private static let store = UserDefaults.standard

  /// 앱이 켜지는 동안 한 번 부른다.
  static func register() {
    BGTaskScheduler.shared.register(forTaskWithIdentifier: task, using: .global()) { task in
      schedule()
      check { task.setTaskCompleted(success: true) }
    }
  }

  static func set(on: Bool, since: Double, atLeast: Int) {
    UNUserNotificationCenter.current().removeDeliveredNotifications(withIdentifiers: [task])
    store.set(on ? since : 0, forKey: "newPhotosSince")
    store.set(atLeast, forKey: "newPhotosAtLeast")
    guard on else { return BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: task) }
    UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in }
    schedule()
  }

  private static func schedule() {
    let request = BGAppRefreshTaskRequest(identifier: task)
    request.earliestBeginDate = Date(timeIntervalSinceNow: 20 * 60 * 60)
    try? BGTaskScheduler.shared.submit(request)
  }

  private static func check(_ done: @escaping () -> Void) {
    let since = store.double(forKey: "newPhotosSince")
    guard since > 0, store.double(forKey: "newPhotosTold") != since,
      PHPhotoLibrary.authorizationStatus(for: .readWrite) == .authorized
    else { return done() }
    let newer = PHFetchOptions()
    newer.predicate = NSPredicate(
      format: "creationDate > %@", Date(timeIntervalSince1970: since / 1000) as NSDate)
    let count = PHAsset.fetchAssets(with: newer).count
    guard count >= store.integer(forKey: "newPhotosAtLeast") else { return done() }

    let content = UNMutableNotificationContent()
    content.title = String(
      format: NSLocalizedString("new.title", comment: ""), count.formatted())
    content.body = NSLocalizedString("new.body", comment: "")
    content.sound = .default
    UNUserNotificationCenter.current().add(
      UNNotificationRequest(identifier: task, content: content, trigger: nil)
    ) { error in
      if error == nil { store.set(since, forKey: "newPhotosTold") }
      done()
    }
  }
}

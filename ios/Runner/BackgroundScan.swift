import BackgroundTasks
import UIKit

/// 앱을 나가 있어도 정리가 이어지게 한다. 분석은 앱 안에서 그대로 돌고, 여기서는
/// 시스템에 "아직 일하는 중"이라고 알리기만 한다.
///
/// - iOS 26부터: 진행 상황을 화면에 띄운 채 계속 돈다(BGContinuedProcessingTask).
/// - 그 전: 나간 직후 잠깐 돌고, 나머지는 시스템이 고른 때(주로 충전 중)에 잇는다.
///
/// 시간이 다 되면 앱이 그 자리에서 멈췄다가 다시 열 때 이어진다.
final class BackgroundScan {
  static let shared = BackgroundScan()

  private let continued = "com.soyellll.photoTidy.scan"
  private let later = "com.soyellll.photoTidy.later"
  private var running = false
  private var done = 0
  private var total = 0
  private var held: [BGTask] = []
  private var grace = UIBackgroundTaskIdentifier.invalid

  /// 앱이 켜지는 동안 한 번 부른다.
  func register() {
    BGTaskScheduler.shared.register(forTaskWithIdentifier: later, using: .main) { [self] in hold($0) }
    if #available(iOS 26.0, *) {
      BGTaskScheduler.shared.register(forTaskWithIdentifier: continued, using: .main) { [self] in
        hold($0)
      }
    }
    let center = NotificationCenter.default
    center.addObserver(
      forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main
    ) { [self] _ in left() }
    center.addObserver(
      forName: UIApplication.willEnterForegroundNotification, object: nil, queue: .main
    ) { [self] _ in returned() }
  }

  func start(done: Int, total: Int) {
    running = true
    update(done: done, total: total)
    if #available(iOS 26.0, *) {
      let request = BGContinuedProcessingTaskRequest(
        identifier: continued, title: title, subtitle: subtitle)
      try? BGTaskScheduler.shared.submit(request)
    }
  }

  func update(done: Int, total: Int) {
    self.done = done
    self.total = total
    guard #available(iOS 26.0, *) else { return }
    for case let task as BGContinuedProcessingTask in held {
      task.progress.totalUnitCount = Int64(max(total, 1))
      task.progress.completedUnitCount = Int64(done)
      task.updateTitle(title, subtitle: subtitle)
    }
  }

  func finish() {
    running = false
    held.forEach { $0.setTaskCompleted(success: true) }
    held.removeAll()
    BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: later)
    if #available(iOS 26.0, *) {
      BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: continued)
    }
    endGrace()
  }

  private var title: String { NSLocalizedString("scan.title", comment: "") }
  private var subtitle: String {
    String(format: NSLocalizedString("scan.progress", comment: ""), done.formatted(), total.formatted())
  }

  private func hold(_ task: BGTask) {
    // 정리 중이 아닌데 깨어났으면(앱이 새로 켜진 경우) 할 일이 없다.
    guard running else { return task.setTaskCompleted(success: true) }
    held.append(task)
    update(done: done, total: total)
    task.expirationHandler = { [weak self] in
      DispatchQueue.main.async {
        guard let self, let i = self.held.firstIndex(where: { $0 === task }) else { return }
        self.held.remove(at: i)
        self.askLater()
        task.setTaskCompleted(success: false)
      }
    }
  }

  private func left() {
    guard running, grace == .invalid else { return }
    grace = UIApplication.shared.beginBackgroundTask { [self] in endGrace() }
    askLater()
  }

  private func returned() {
    BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: later)
    endGrace()
  }

  private func askLater() {
    guard running else { return }
    try? BGTaskScheduler.shared.submit(BGProcessingTaskRequest(identifier: later))
  }

  private func endGrace() {
    guard grace != .invalid else { return }
    UIApplication.shared.endBackgroundTask(grace)
    grace = .invalid
  }
}

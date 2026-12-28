import SwiftUI

@main
struct BookshelfApp: App {
    var body: some Scene {
        WindowGroup {
            ShelfView().ignoresSafeArea().onOpenURL { ShelfViewController.open($0) }
        }
    }
}

private struct ShelfView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> ShelfViewController { ShelfViewController() }
    func updateUIViewController(_ controller: ShelfViewController, context: Context) {}
}

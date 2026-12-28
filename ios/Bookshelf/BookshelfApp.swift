import SwiftUI

@main
struct BookshelfApp: App {
    var body: some Scene {
        WindowGroup {
            ShelfView().ignoresSafeArea()
        }
    }
}

private struct ShelfView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> ShelfViewController { ShelfViewController() }
    func updateUIViewController(_ controller: ShelfViewController, context: Context) {}
}

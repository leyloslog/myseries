import Photos

/// 사진 앱에 '사진정리' 폴더를 만들고 그 안에 앨범을 만든다. 사진은 복사하거나 옮기지 않는다.
/// 폴더 안에서만 찾으므로 사용자가 직접 만든 같은 이름의 앨범은 건드리지 않는다.
enum AlbumWriter {
  /// 새로 만들 폴더 이름(앱의 언어)과, 다른 언어로 쓰던 때의 이름까지 모두.
  static var folderName = "사진정리"
  static var folderNames = ["사진정리"]

  /// 앨범에 들어 있는 사진 수(여러 앨범에 있으면 한 번만 센다).
  static func write(_ albums: [(name: String, ids: [String])]) throws -> Int {
    let folder = try findFolder() ?? makeFolder()
    var existing: [String: PHAssetCollection] = [:]
    PHCollection.fetchCollections(in: folder, options: nil).enumerateObjects { c, _, _ in
      if let album = c as? PHAssetCollection, let title = album.localizedTitle { existing[title] = album }
    }

    let byDate = PHFetchOptions()
    byDate.sortDescriptors = [NSSortDescriptor(key: "creationDate", ascending: true)]
    var placed = Set<String>()
    for (name, ids) in albums {
      let photos = PHAsset.fetchAssets(withLocalIdentifiers: ids, options: byDate)
      photos.enumerateObjects { a, _, _ in placed.insert(a.localIdentifier) }

      guard let album = existing[name] else {
        try PHPhotoLibrary.shared().performChangesAndWait {
          let new = PHAssetCollectionChangeRequest.creationRequestForAssetCollection(withTitle: name)
          new.addAssets(photos)
          PHCollectionListChangeRequest(for: folder)?
            .addChildCollections([new.placeholderForCreatedAssetCollection] as NSArray)
        }
        continue
      }
      var inside = Set<String>()
      PHAsset.fetchAssets(in: album, options: nil).enumerateObjects { a, _, _ in
        inside.insert(a.localIdentifier)
      }
      var missing: [PHAsset] = []
      photos.enumerateObjects { a, _, _ in
        if !inside.contains(a.localIdentifier) { missing.append(a) }
      }
      if missing.isEmpty { continue }
      try PHPhotoLibrary.shared().performChangesAndWait {
        PHAssetCollectionChangeRequest(for: album)?.addAssets(missing as NSArray)
      }
    }
    return placed.count
  }

  static func findFolder() -> PHCollectionList? {
    let named = PHFetchOptions()
    named.predicate = NSPredicate(format: "localizedTitle IN %@", folderNames)
    return PHCollectionList.fetchCollectionLists(with: .folder, subtype: .any, options: named).firstObject
  }

  private static func makeFolder() throws -> PHCollectionList {
    try PHPhotoLibrary.shared().performChangesAndWait {
      _ = PHCollectionListChangeRequest.creationRequestForCollectionList(withTitle: folderName)
    }
    guard let folder = findFolder() else { throw CocoaError(.fileNoSuchFile) }
    return folder
  }
}

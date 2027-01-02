import CryptoKit
import GoogleSignIn
import Photos
import UniformTypeIdentifiers

struct Message: LocalizedError {
    let errorDescription: String?
    init(_ text: String) { errorDescription = text }
}

struct GoogleDrive {
    typealias Object = [String: Any]
    static let scope = "https://www.googleapis.com/auth/drive.file"
    private let files = "https://www.googleapis.com/drive/v3/files"
    let user: GIDGoogleUser

    @MainActor static func login() async throws -> GIDGoogleUser {
        guard let id = Bundle.main.object(forInfoDictionaryKey: "GIDClientID") as? String,
              !id.hasPrefix("configure-") else {
            throw Message("Google sign-in isn’t set up in this build")
        }
        guard let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene })
            .first(where: { $0.activationState == .foregroundActive }),
              let root = scene.keyWindow?.rootViewController else {
            throw Message("Open Dida again.")
        }
        let result = try await GIDSignIn.sharedInstance.signIn(withPresenting: root, hint: nil, additionalScopes: [scope])
        guard result.user.grantedScopes?.contains(scope) == true else {
            GIDSignIn.sharedInstance.signOut()
            throw Message("Dida needs permission to save to Drive.")
        }
        return result.user
    }

    private func request(_ path: String, query: [String: String] = [:], body: Object? = nil) async throws -> (Data, HTTPURLResponse) {
        var parts = URLComponents(string: path)!
        parts.queryItems = query.map { URLQueryItem(name: $0.key, value: $0.value) }
        var req = URLRequest(url: parts.url!)
        if let body {
            req.httpMethod = "POST"
            req.httpBody = try JSONSerialization.data(withJSONObject: body)
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        let current = try await user.refreshTokensIfNeeded()
        req.setValue("Bearer " + current.accessToken.tokenString, forHTTPHeaderField: "Authorization")
        let (data, response) = try await URLSession.shared.data(for: req)
        guard let result = response as? HTTPURLResponse, (200..<300).contains(result.statusCode) else {
            throw Message("Check the Drive connection and try again.")
        }
        return (data, result)
    }

    private func find(_ filter: String, fields: String = "id,sha256Checksum,size") async throws -> [Object] {
        var query = ["q": "trashed = false and " + filter, "spaces": "drive",
                     "fields": "nextPageToken,files(\(fields))", "pageSize": "1000"]
        var rows: [Object] = []
        repeat {
            let (data, _) = try await request(files, query: query)
            guard let result = try JSONSerialization.jsonObject(with: data) as? Object,
                  let batch = result["files"] as? [Object] else { throw Message("Couldn’t read your Drive.") }
            rows.append(contentsOf: batch)
            query["pageToken"] = result["nextPageToken"] as? String
        } while query["pageToken"] != nil
        return rows.sorted { ($0["id"] as? String ?? "") < ($1["id"] as? String ?? "") }
    }

    func destination(day: String) async throws -> String {
        let folder = "application/vnd.google-apps.folder"
        var parent = "root"
        for name in ["Dida"] + day.components(separatedBy: "-") + ["Photos"] {
            let root = parent == "root"
            let match = root ? "properties has { key='didaRoot' and value='1' }" : "name='\(name)'"
            let found = try await find("'\(parent)' in parents and mimeType='\(folder)' and \(match)")
            if let id = found.first?["id"] as? String {
                parent = id
            } else {
                var meta: Object = ["parents": [parent], "mimeType": folder, "name": name]
                if root { meta["properties"] = ["didaRoot": "1"] }
                let (data, _) = try await request(files, query: ["fields": "id"], body: meta)
                guard let file = try JSONSerialization.jsonObject(with: data) as? Object,
                      let id = file["id"] as? String else { throw Message("Couldn’t create the folder.") }
                parent = id
            }
        }
        return parent
    }

    func upload(_ photo: PHAsset, day: String, parent: String) async throws -> Bool {
        guard let resource = PHAssetResource.assetResources(for: photo).first(where: { $0.type == .photo }) else {
            throw Message("Couldn’t find the original photo.")
        }
        let local = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: local) }
        let options = PHAssetResourceRequestOptions()
        options.isNetworkAccessAllowed = true
        try await withCheckedThrowingContinuation { (result: CheckedContinuation<Void, Error>) in
            PHAssetResourceManager.default().writeData(for: resource, toFile: local, options: options) { error in
                if let error { result.resume(throwing: error) } else { result.resume() }
            }
        }
        let bytes = try Data(contentsOf: local, options: .mappedIfSafe)
        let key = SHA256.hash(data: bytes).map { String(format: "%02x", $0) }.joined()
        let existing = try await find("properties has { key='didaRole' and value='item' } and properties has { key='didaKey' and value='\(key)' }")
        if existing.contains(where: { $0["sha256Checksum"] as? String == key }) { return false }
        let meta: Object = [
            "name": resource.originalFilename, "parents": [parent],
            "properties": ["didaDay": day, "didaRole": "item", "didaKey": key, "didaSource": "iPhone"]
        ]
        let (_, start) = try await request("https://www.googleapis.com/upload/drive/v3/files",
            query: ["uploadType": "resumable", "fields": "id,size,sha256Checksum"], body: meta)
        guard let location = start.value(forHTTPHeaderField: "Location"), let url = URL(string: location),
              url.scheme == "https", url.host == "www.googleapis.com" else { throw Message("The Drive address couldn’t be verified.") }
        var req = URLRequest(url: url)
        req.httpMethod = "PUT"
        req.setValue(UTType(resource.uniformTypeIdentifier)?.preferredMIMEType ?? "application/octet-stream",
                     forHTTPHeaderField: "Content-Type")
        let (data, response) = try await URLSession.shared.upload(for: req, fromFile: local)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode),
              let file = try JSONSerialization.jsonObject(with: data) as? Object,
              file["sha256Checksum"] as? String == key, file["size"] as? String == String(bytes.count) else {
            throw Message("Couldn’t confirm the upload. Try again.")
        }
        return true
    }

    // daily-brief.json first. Older Mac versions only stored Markdown.
    func brief(day: String) async throws -> (data: Data, folder: String?, shared: Bool)? {
        for role in ["briefData", "brief"] {
            let found = try await find("properties has { key='didaRole' and value='\(role)' } and properties has { key='didaDay' and value='\(day)' }", fields: "id,parents")
            if let id = found.first?["id"] as? String {
                let data = try await request(files + "/" + id, query: ["alt": "media"]).0
                return (data, (found[0]["parents"] as? [String])?.first, role == "briefData")
            }
        }
        return nil
    }

    // How many items each day holds, for the dots under the dates.
    func activity(since day: Date) async throws -> [String: Int] {
        let start = ISO8601DateFormatter().string(from: day)
        let found = try await find("properties has { key='didaRole' and value='item' } and createdTime > '\(start)'",
                                   fields: "id,properties")
        var days: [String: Set<String>] = [:]
        for file in found {
            guard let values = file["properties"] as? [String: String], let key = values["didaDay"] else { continue }
            days[key, default: []].insert(values["didaKey"] ?? file["id"] as? String ?? "")
        }
        return days.mapValues(\.count)
    }

    // PDFs come down once for their first page and page count. Everything else
    // uses the picture Drive already made, or the photo itself.
    func preview(_ id: String) async throws -> Preview? {
        let (data, _) = try await request(files + "/" + id, query: ["fields": "mimeType,size,thumbnailLink"])
        guard let file = try JSONSerialization.jsonObject(with: data) as? Object, let type = file["mimeType"] as? String else { return nil }
        let small = (Int(file["size"] as? String ?? "") ?? .max) <= 25_000_000
        if type == "application/pdf", small {
            let local = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".pdf")
            defer { try? FileManager.default.removeItem(at: local) }
            try await request(files + "/" + id, query: ["alt": "media"]).0.write(to: local)
            return await Previews.document(local, pdf: true)
        }
        if let link = file["thumbnailLink"] as? String, let image = try? await thumbnail(link) { return Preview(image: image) }
        guard type.hasPrefix("image/"), small,
              let image = UIImage(data: try await request(files + "/" + id, query: ["alt": "media"]).0) else { return nil }
        return Preview(image: await image.byPreparingThumbnail(ofSize: Previews.fitted(image.size)))
    }

    private func thumbnail(_ link: String) async throws -> UIImage? {
        let large = link.replacingOccurrences(of: "=s[0-9]+$", with: "=s1200", options: .regularExpression)
        // The sign-in token only ever goes to Google.
        guard let url = URL(string: large), url.scheme == "https", url.host?.hasSuffix(".googleusercontent.com") == true else { return nil }
        var req = URLRequest(url: url)
        req.setValue("Bearer " + (try await user.refreshTokensIfNeeded()).accessToken.tokenString, forHTTPHeaderField: "Authorization")
        let (data, response) = try await URLSession.shared.data(for: req)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { return nil }
        return UIImage(data: data)
    }

    static func handle(_ url: URL) { _ = GIDSignIn.sharedInstance.handle(url) }
}

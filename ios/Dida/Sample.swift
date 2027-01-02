#if DEBUG
import Photos
import UIKit

// Review data for the simulator. Nothing here is in a release build.
enum Sample {
    static func has(_ flag: String) -> Bool { ProcessInfo.processInfo.arguments.contains(flag) }
    static var on: Bool { has("-DidaSample") }
    static var connected: Bool { has("-DidaConnected") }
    static var dark: Bool { has("-DidaDark") }

    static func day(_ back: Int) -> String {
        DailyBrief.key(Calendar.current.date(byAdding: .day, value: -back, to: Date())!)
    }
    static var activity: [String: Int] {
        Dictionary(uniqueKeysWithValues: [0: 3, 1: 2, 3: 6, 4: 1, 6: 9, 7: 2, 9: 4, 12: 1].map { (day($0.key), $0.value) })
    }
    static func brief(_ key: String) -> DailyBrief? {
        guard key == day(1) else { return nil }
        let today = DailyBrief.sample
        return DailyBrief(day: key, updatedAt: today.updatedAt, summary: "1 photo, 1 file",
                          counts: ["photos": 1, "files": 1, "links": 0], items: Array(today.items.suffix(2)))
    }

    static func preview(of item: DailyBrief.Item) async -> Preview? {
        if Medium(item) == .photo { return await photo() }
        let file = FileManager.default.temporaryDirectory.appendingPathComponent("sample.pdf")
        try? agenda().write(to: file)
        return await Previews.document(file, pdf: true)
    }

    // One of the landscapes every simulator comes with.
    private static func photo() async -> Preview? {
        guard Today.allowed else { return nil }
        let options = PHFetchOptions()
        options.sortDescriptors = [NSSortDescriptor(key: "creationDate", ascending: true)]
        guard let asset = PHAsset.fetchAssets(with: .image, options: options).firstObject else { return nil }
        let request = PHImageRequestOptions()
        request.deliveryMode = .highQualityFormat
        request.isNetworkAccessAllowed = true
        let image: UIImage? = await withCheckedContinuation { done in
            PHImageManager.default().requestImage(for: asset, targetSize: CGSize(width: 1200, height: 1200),
                contentMode: .aspectFit, options: request) { image, _ in done.resume(returning: image) }
        }
        return image.map { Preview(image: $0) }
    }

    private static func agenda() -> Data {
        let page = CGRect(x: 0, y: 0, width: 612, height: 792)
        return UIGraphicsPDFRenderer(bounds: page).pdfData { pdf in
            for number in 1...4 {
                pdf.beginPage()
                func write(_ text: String, _ y: CGFloat, _ size: CGFloat, _ weight: UIFont.Weight = .regular) {
                    (text as NSString).draw(in: CGRect(x: 64, y: y, width: 484, height: 200), withAttributes: [
                        .font: UIFont.systemFont(ofSize: size, weight: weight), .foregroundColor: UIColor.black])
                }
                write(number == 1 ? "Meetup agenda" : "Notes \(number - 1)", 72, 44, .semibold)
                write("Saturday, 2 PM · Dolores Park", 136, 22)
                for (row, line) in ["Welcome and introductions", "What we saved this week", "Three short demos",
                                    "Questions and next dates"].enumerated() {
                    write("\(row + 1).  \(line)", 220 + CGFloat(row) * 72, 26, .medium)
                }
            }
        }
    }
}
#endif

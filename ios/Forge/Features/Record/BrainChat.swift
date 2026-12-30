import SwiftUI

/// Questions put to one record, and what it answered.
@MainActor @Observable final class BrainChat {
  var turns: [BrainTurn] = []
  var busy = false
  var asking = ""
  var error: String?
  /// The results the last answer rests on.
  var using: Set<String> { Set(turns.last?.a.uses ?? []) }

  func ask(_ q: String, of member: UUID) async {
    let q = q.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !q.isEmpty, !busy else { return }
    busy = true; asking = q; error = nil
    do { let a = try await API.askRecord(member, q, before: turns); withAnimation(.snappy) { turns.append(BrainTurn(q: q, a: a)) } }
    catch { self.error = friendly(error) }
    busy = false; asking = ""
  }
}

/// The box you ask in, with questions this record can answer.
struct BrainBox: View {
  @Bindable var chat: BrainChat
  let member: UUID, first: String, own: Bool, facts: [BrainFact]
  @Environment(\.palette) private var p
  @State private var text = ""

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      HStack(spacing: 8) {
        TextField(own ? "What have I tested?" : "Has \(first) led a team?", text: $text).font(.system(size: 17)).foregroundStyle(p.text).submitLabel(.send).onSubmit(send)
          .accessibilityLabel("Ask this record")
        Button(action: send) {
          Group { if chat.busy { ProgressView().tint(p.onAccent) } else { Icon("arrow.up").font(.system(size: 16, weight: .semibold)) } }
            .foregroundStyle(p.onAccent).frame(width: 40, height: 40).background(p.accent, in: Circle())
        }
        .buttonStyle(PressStyle()).disabled(chat.busy || facts.isEmpty).accessibilityLabel("Ask")
      }
      .padding(.leading, 18).padding(.trailing, 9).frame(height: 58)
      .background(p.surface, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
      .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(p.border, lineWidth: 0.5))
      ScrollView(.horizontal) {
        HStack(spacing: 8) {
          ForEach(chat.turns.last?.a.next.isEmpty == false ? chat.turns.last!.a.next : Brain.starters(facts, first: first, own: own), id: \.self) { q in
            Button(q) { Task { await chat.ask(q, of: member) } }
              .font(.footnote.weight(.medium)).foregroundStyle(p.text2).padding(.horizontal, 13).frame(minHeight: 36)
              .background(p.surface, in: Capsule()).overlay(Capsule().strokeBorder(p.border, lineWidth: 0.5)).buttonStyle(.plain)
          }
        }
        .padding(.horizontal, 20)
      }
      .scrollIndicators(.hidden).padding(.horizontal, -20).disabled(chat.busy)
    }
  }

  private func send() { let q = text; text = ""; Task { await chat.ask(q, of: member) } }
}

/// What it answered, newest first, each with the signed results behind it.
struct BrainAnswers: View {
  let chat: BrainChat
  let titles: [String: BrainFact]
  @Environment(\.palette) private var p

  var body: some View {
    if chat.busy { Text("Reading your signed work for “\(chat.asking)”").font(.subheadline).foregroundStyle(p.muted) }
    if let e = chat.error { Text(e).font(.footnote).foregroundStyle(p.danger) }
    ForEach(chat.turns.reversed()) { t in
      VStack(alignment: .leading, spacing: 10) {
        Text(t.q).font(.footnote).foregroundStyle(p.muted)
        Text(t.a.answer).font(.system(size: 19, weight: .light)).tracking(-0.3).lineSpacing(3).foregroundStyle(p.text).fixedSize(horizontal: false, vertical: true).textSelection(.enabled)
        ForEach(t.a.uses.compactMap { titles[$0] }) { f in
          HStack(alignment: .top, spacing: 8) {
            Icon("checkmark.seal.fill").font(.footnote).foregroundStyle(p.ok).padding(.top, 2)
            VStack(alignment: .leading, spacing: 1) {
              Text(f.title).font(.footnote).foregroundStyle(p.text2).fixedSize(horizontal: false, vertical: true)
              Text([f.signer, f.from].filter { !$0.isEmpty }.joined(separator: ", ")).font(.caption).foregroundStyle(p.ok)
            }
          }
        }
        if !t.a.missing.isEmpty {
          HStack(alignment: .top, spacing: 8) {
            Circle().strokeBorder(p.wait, style: StrokeStyle(lineWidth: 1.4, dash: [3, 2.5])).frame(width: 14, height: 14).padding(.top, 2)
            Text("Not signed yet: \(t.a.missing)").font(.footnote).foregroundStyle(p.wait)
          }
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .transition(.opacity.combined(with: .move(edge: .top)))
    }
  }
}

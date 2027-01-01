import SwiftUI

struct SignInView: View {
  @Environment(Session.self) private var session
  @Environment(\.palette) private var p
  @Environment(\.openURL) private var openURL
  @State private var email = ""
  @State private var password = ""
  @State private var busy = false
  @State private var error: String?
  @State private var signingUp = false
  @State private var forgot = false
  @FocusState private var field: Field?
  enum Field { case email, password }

  var body: some View {
    ZStack {
      p.bg.ignoresSafeArea()
      RadialGradient(colors: [Color(hex: 0xC47750).opacity(0.22), .clear], center: .topLeading, startRadius: 16, endRadius: 330)
        .ignoresSafeArea().accessibilityHidden(true)
      ScrollView {
        VStack(alignment: .leading, spacing: 28) {
          Spacer(minLength: 60)
          VStack(alignment: .leading, spacing: 10) {
            Text("BRAZEWORK").font(.footnote.weight(.bold)).tracking(4).foregroundStyle(p.muted)
            Text("Build it. Prove it. Own it.")
              .font(.largeTitle.weight(.semibold))
              .foregroundStyle(p.text)
              .accessibilityAddTraits(.isHeader)
            Text("Your work, signed by the people who saw it. Torch, your career engine, takes it to the opportunities looking for it.")
              .font(.callout).foregroundStyle(p.muted)
          }
          VStack(spacing: 12) {
            TextField("Email", text: $email)
              .textContentType(.username).keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled()
              .focused($field, equals: .email).submitLabel(.next).onSubmit { field = .password }
              .modifier(InputStyle())
            SecureField("Password", text: $password)
              .textContentType(.password).focused($field, equals: .password).submitLabel(.go).onSubmit { Task { await submit() } }
              .modifier(InputStyle())
            if let error { Label(error, icon: "exclamationmark.circle").font(.footnote).foregroundStyle(p.danger).frame(maxWidth: .infinity, alignment: .leading) }
            Button { Task { await submit() } } label: { if busy { ProgressView().tint(p.onAccent) } else { Text("Log in") } }
              .buttonStyle(PrimaryButtonStyle())
              .disabled(email.isEmpty || password.isEmpty || busy)
            Button("Forgot password?") { forgot = true }.font(.footnote).foregroundStyle(p.muted)
          }
          HStack(spacing: 4) {
            Text("New to Brazework?").foregroundStyle(p.muted)
            Button("Create an account") { signingUp = true }.fontWeight(.semibold)
          }
          .font(.subheadline)
          .frame(maxWidth: .infinity)
        }
        .padding(.horizontal, 24)
      }
      .scrollDismissesKeyboard(.interactively)
    }
    .fullScreenCover(isPresented: $signingUp) { SignUpView() }
    .sheet(isPresented: $forgot) { ForgotPasswordView() }
    #if DEBUG
    .task { if ProcessInfo.processInfo.environment["FORGE_TEST_SIGNUP"] != nil { signingUp = true } }
    #endif
  }

  private func submit() async {
    busy = true; error = nil
    defer { busy = false }
    do { try await session.signIn(email: email, password: password) } catch { self.error = friendly(error) }
  }
}

private struct InputStyle: ViewModifier {
  @Environment(\.palette) private var p
  func body(content: Content) -> some View {
    content
      .padding(.horizontal, 16).frame(minHeight: 52)
      .background(p.surface, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
      .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(p.border, lineWidth: 1))
  }
}

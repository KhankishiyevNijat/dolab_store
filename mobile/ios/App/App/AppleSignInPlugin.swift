import AuthenticationServices
import Capacitor
import CryptoKit
import UIKit

// "Apple ilə daxil ol": telefonun öz pəncərəsi açılır, nəticəni (identityToken) Supabase yoxlayır
@objc(AppleSignInPlugin)
class AppleSignInPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "AppleSignInPlugin"
    let jsName = "AppleSignIn"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "authorize", returnType: CAPPluginReturnPromise)
    ]
    private var pending: CAPPluginCall?

    @objc func authorize(_ call: CAPPluginCall) {
        guard let nonce = call.getString("nonce") else { call.reject("nonce yoxdur"); return }
        DispatchQueue.main.async {
            guard self.pending == nil else { call.reject("Pəncərə artıq açıqdır", "CANCELED"); return }
            self.pending = call
            let request = ASAuthorizationAppleIDProvider().createRequest()
            request.requestedScopes = [.fullName, .email]
            // Apple-a kodun izi gedir, özü yox: Supabase ikisini tutuşdurur
            request.nonce = SHA256.hash(data: Data(nonce.utf8)).map { String(format: "%02x", $0) }.joined()
            let controller = ASAuthorizationController(authorizationRequests: [request])
            controller.delegate = self
            controller.presentationContextProvider = self
            controller.performRequests()
        }
    }
}

extension AppleSignInPlugin: ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        let call = pending
        pending = nil
        guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
              let data = credential.identityToken, let token = String(data: data, encoding: .utf8) else {
            call?.reject("Apple cavab vermədi")
            return
        }
        // Adı Apple yalnız ilk girişdə verir
        let name = credential.fullName.map { PersonNameComponentsFormatter().string(from: $0) } ?? ""
        call?.resolve(["identityToken": token, "fullName": name])
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        let canceled = (error as? ASAuthorizationError)?.code == .canceled
        pending?.reject(error.localizedDescription, canceled ? "CANCELED" : nil, error)
        pending = nil
    }
}

class DolabViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(AppleSignInPlugin())
    }
}

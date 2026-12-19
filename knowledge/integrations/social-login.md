# Tài khoản và đăng nhập Google, Facebook

## 1. Tài khoản và đăng nhập thường

**Xác thực** xác định ai đang dùng phiên. **Phân quyền** áp dụng quyền trên tài nguyên theo [bảng phân quyền](../domain/ecommerce-domain.md). Mật khẩu, Google và Facebook đều dùng phiên do shop cấp.

### Từ điển thuộc tính PostgreSQL đề xuất

| Bảng.trường | Kiểu | Ràng buộc | Ý nghĩa |
| --- | --- | --- | --- |
| `users.id` | `uuid` | Khóa chính, backend tạo | ID nội bộ dùng cho đơn hàng, giỏ và phiên. |
| `users.username` | `varchar(32)` | Bắt buộc, duy nhất, 3–32 ký tự `a-z`, `0-9`, `_` | Tên đăng nhập. Backend cấp tên duy nhất lúc tạo tài khoản xã hội. |
| `users.email` | `varchar(254)` | Duy nhất nếu có, có thể rỗng với tài khoản xã hội | Email đã xác minh. Giữ địa chỉ gốc. Khi so sánh ở shop, cắt khoảng trắng, bỏ phân biệt hoa/thường và giữ dấu chấm, hậu tố `+`. |
| `users.email_verified_at` | `timestamptz` | Có cùng `email`, rỗng khi thiếu email | Thời điểm xác minh email hiện tại. |
| `users.full_name` | `varchar(120)` | Có thể rỗng, Unicode | Tên hiển thị, độc lập với tên người nhận. |
| `users.phone` | `varchar(20)` | Có thể rỗng | Số liên hệ dạng chuỗi, giữ dấu `+` hoặc số `0` đầu. |
| `users.avatar_url` | `text` | Có thể rỗng | Ảnh người dùng chọn hoặc URL HTTPS từ nguồn tin cậy. |
| `users.password_hash` | `text` | Có thể rỗng với tài khoản xã hội | Hash Argon2id, dùng trong backend. |
| `users.role` | `enum` | `USER`, `ADMIN`, mặc định `USER` | Vai trò của shop. |
| `users.status` | `enum` | `ACTIVE`, `BLOCKED`, mặc định `ACTIVE` | Trạng thái của tài khoản đã tạo. |
| `users.created_at`, `updated_at`, `last_login_at` | `timestamptz` | `last_login_at` có thể rỗng | Mốc tạo, cập nhật, đăng nhập gần nhất. |
| `social_identities.user_id` | `uuid` | Khóa ngoại `users.id` | Tài khoản shop đã liên kết. |
| `social_identities.provider`, `provider_subject` | `enum`, `varchar(255)` | `GOOGLE` hoặc `FACEBOOK`. `UNIQUE(provider, provider_subject)` trong từng môi trường. Nếu mỗi User chỉ có một liên kết theo nhà cung cấp, thêm `UNIQUE(user_id, provider)`. | ID theo bảng mục 2. Lập kế hoạch ánh xạ nếu thay App ID Facebook đang dùng. |
| `social_identities.linked_at` | `timestamptz` | Bắt buộc | Mốc liên kết phục vụ quản trị và kiểm tra. |

**Đăng ký và xác minh email.** Đăng ký đang chờ được lưu trong `email_challenges`. Người nhận mở liên kết, chọn username và mật khẩu rồi gửi biểu mẫu. Chỉ khi xác minh thành công, backend mới tạo `users` với `ACTIVE`, `USER` và email đã xác minh. Khi thêm hoặc đổi email, yêu cầu xác thực lại, gắn yêu cầu với `user_id` và địa chỉ mới, giữ email cũ đến khi xác minh xong và thông báo cho địa chỉ cũ nếu có. [OWASP Email Verification][owasp-email]

Mỗi yêu cầu lưu đích, mục đích, `token_hash`, `expires_at`, `used_at` và `user_id` khi có. Sinh token ngẫu nhiên an toàn, đề xuất hạn 24 giờ cho xác minh email. Lượt mở liên kết hiển thị biểu mẫu. Khi gửi biểu mẫu, kiểm tra hạn, mục đích, đích, tài khoản liên quan và ràng buộc duy nhất của email. Đánh dấu đã dùng cùng giao dịch cập nhật tài khoản. Giới hạn số lần gửi và vô hiệu liên kết cũ cùng mục đích khi cấp lại cho cùng yêu cầu. [OWASP Email Verification][owasp-email]

**Đăng nhập và phiên.** Dùng username hoặc email đã xác minh, kiểm tra Argon2id, giới hạn lần thử và trả thông báo lỗi chung. Backend cấp mới mã phiên ngẫu nhiên khi đăng nhập hoặc đổi đặc quyền. Cookie chỉ mang mã phiên, giới hạn theo host, đặt `HttpOnly`, `Secure` trên HTTPS, `SameSite=Lax`. PostgreSQL lưu mã băm của mã phiên cùng `user_id`, `created_at`, `last_seen_at`, `expires_at`, `revoked_at`. Đề xuất hết phiên sau 30 phút không hoạt động với User, 15 phút với Admin, và tối đa 8 giờ cho cả hai. Backend kiểm tra cả hai hạn khi nhận yêu cầu. Đăng xuất dùng `POST` có bảo vệ CSRF, thu hồi phiên ở server và xóa cookie. Khóa tài khoản hoặc đặt lại mật khẩu thu hồi toàn bộ phiên của tài khoản. [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) · [OWASP Session Management][owasp-session]

**Đặt lại mật khẩu, nếu nhóm duyệt.** Trả cùng thông báo cho mọi email, giới hạn số lần yêu cầu, gửi liên kết đến email đã xác minh của tài khoản có mật khẩu. Token gắn với tài khoản, có mục đích riêng, dùng một lần và đề xuất hết hạn sau 15 phút. Khi đổi hash thành công, tiêu thụ token, vô hiệu các liên kết đặt lại còn lại và thu hồi mọi phiên. Người dùng quay lại màn hình đăng nhập. Tài khoản chỉ dùng Google/Facebook tiếp tục dùng nhà cung cấp đã liên kết. [OWASP Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)

## 2. Social Login trên FastAPI

### Luồng xác thực đề xuất

OAuth 2.0 cấp quyền giới hạn để shop lấy dữ liệu. Google dùng thêm OpenID Connect (OIDC) để xác thực danh tính. `Client ID`/`App ID` nhận diện ứng dụng, còn `Client Secret`/`App Secret` xác thực backend. Callback là URL đã đăng ký để trình duyệt quay về sau khi chấp thuận hoặc hủy.

1. Tại `/auth/google/start` hoặc `/auth/facebook/start`, tạo `state` ngẫu nhiên, dùng một lần, gắn với trình duyệt, nhà cung cấp và mục đích. Với Google tạo thêm `nonce` và cặp PKCE `S256`. Chỉ lưu điểm quay lại theo danh sách đường dẫn nội bộ được phép, như `/checkout`.
2. Callback nhận `code` hoặc lỗi. Kiểm tra khớp `state`, trình duyệt, nhà cung cấp, mục đích và hạn giao dịch, rồi tiêu thụ giao dịch một lần. Khi liên kết, kiểm tra thêm phiên và tài khoản đã xác thực lại. Đổi code qua HTTPS bằng cấu hình của môi trường. Với Google gửi `code_verifier` của giao dịch.
3. Xác minh danh tính theo nhà cung cấp, áp dụng mục 3 để tra hoặc liên kết tài khoản, rồi cấp phiên shop khi đăng nhập thành công. Chuyển hướng sang URL nội bộ đã bỏ các tham số OAuth. [Google OAuth web server][google-oauth] · [Meta Manual Login Flow][meta-flow] · [OWASP OAuth2][owasp-oauth]

### Cấu hình URL theo môi trường

Đăng ký callback FastAPI khớp scheme, host, port, path và dấu `/` cuối. Khi đổi code, dùng lại đúng `redirect_uri` lúc bắt đầu. Thay `example.com` bằng tên miền của nhóm.

| Nhà cung cấp | Local hoặc thử nghiệm | Production |
| --- | --- | --- |
| Google | `http://localhost:8000/auth/google/callback` | `https://shop.example.com/auth/google/callback` |
| Facebook | `https://dev-shop.example.com/auth/facebook/callback` qua staging hoặc tunnel HTTPS do nhóm kiểm soát | `https://shop.example.com/auth/facebook/callback` |

Dùng Google project và Meta App riêng cho thử nghiệm và production. Khi dùng tunnel HTTPS, mở route bắt đầu và callback trên cùng hostname để cookie giao dịch quay về đúng nơi. [Google OAuth web server][google-oauth] · [Google Production Readiness][google-production] · [Meta HTTPS](https://developers.facebook.com/docs/facebook-login/changelog/#https-required)

### Google Login từng bước

1. Tạo/chọn project trong Google Cloud Console. Mở **Google Auth Platform → Branding** và điền tên shop, email hỗ trợ và liên hệ. Chuẩn bị trang chủ, chính sách riêng tư và tên miền khi công khai. [Google Branding](https://support.google.com/cloud/answer/15549049)
2. Trong **Audience**, chọn **External → Testing**. Thêm **Test users** khi áp dụng. Google có ngoại lệ danh sách tester khi chỉ xin quyền nhận dạng cơ bản, nên quyền vào shop vẫn do backend kiểm tra. Kiểm tra **Data Access** và xin `openid email profile`. [Google OAuth App States](https://developers.google.com/identity/protocols/oauth2/production-readiness/overview)
3. Trong **Clients**, tạo **Web application** và điền callback ở **Authorized redirect URIs**. Khai báo JavaScript origins nếu thêm OAuth từ JavaScript. Nạp `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` vào backend. [Google Manage OAuth Clients](https://support.google.com/cloud/answer/15549257)
4. Dùng thư viện OIDC đọc Discovery để lấy endpoint và khóa công khai. Sau khi đổi code, kiểm tra chữ ký ID token, `iss`, `aud` khớp Client ID, `exp` và `nonce` của giao dịch. [Google OIDC][google-oidc]
5. Chạy các ca ở mục 4 trong môi trường thử nghiệm. Khi dùng client production, chọn **In production** và hoàn thành xác minh thương hiệu/tên miền theo console. Nếu thêm scope nhạy cảm hoặc hạn chế, kiểm tra yêu cầu xác minh scope. [Google Production Readiness][google-production]

### Facebook Login từng bước

1. Đăng ký Meta Developer, mở **My Apps → Create App**, điền tên và email liên hệ. Chọn **Authenticate and request data from users with Facebook Login**. Kiểm tra **Business** và **Requirements** trước khi tạo. [Meta Create an App](https://developers.facebook.com/documentation/development/create-an-app)
2. Trong **App settings → Basic**, lấy App ID và App Secret, khai báo **App Domains** và website khi được yêu cầu. Mở **Use cases → Facebook Login → Customize → Settings**, bật OAuth web nếu có tùy chọn, thêm callback vào **Valid OAuth Redirect URIs**. [Vị trí tùy chọn trong Meta Dashboard][aws-facebook]
3. Kiểm tra `public_profile` và thêm `email`. Ở chế độ phát triển, mời Tester trong **Roles** và để họ chấp nhận. Với app gắn business portfolio, dùng Business Manager để quản lý lời mời. Dùng Test User nếu Meta cung cấp cho app. Role Tester độc lập với quyền của shop. [Meta App Roles](https://developers.facebook.com/documentation/development/build-and-test/app-roles) · [Meta Development Cycles](https://developers.facebook.com/docs/apps/managing-development-cycle)
4. Nạp `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `FACEBOOK_REDIRECT_URI`, `FACEBOOK_GRAPH_API_VERSION` vào backend và chọn phiên bản Graph API còn hỗ trợ. Dùng `response_type=code`, đổi code tại `/{version}/oauth/access_token`. Qua `debug_token`, kiểm tra tính hợp lệ, App ID, hạn và `user_id`. Gọi `/{version}/me?fields=id,name,email,picture` bằng user access token và kiểm tra `id` khớp `user_id`. [Meta Manual Login Flow][meta-flow] · [Meta Graph API][meta-graph]
5. Điền URL chính sách riêng tư và hướng dẫn hoặc callback xóa dữ liệu. Theo **Requirements**, hoàn tất App Review, quyền truy cập công khai và Business Verification theo use case. Khi đủ điều kiện, chọn **Publish → Go live** rồi thử tài khoản ngoài App roles. [Meta Publish](https://developers.facebook.com/documentation/development/release) · [Meta Data Handling](https://developers.facebook.com/docs/resp-plat-initiatives/individual-processes/data-handling-questions/faqs/) · [Meta Data Deletion](https://developers.facebook.com/docs/facebook-login/overview/v2.4#data-deletion)

### Dữ liệu nhận được và cách dùng

| Dữ liệu | Google OIDC | Facebook Graph API |
| --- | --- | --- |
| Kết quả đổi code | ID token và access token. | User access token và thời hạn để đọc Graph API. |
| ID định danh | `sub` từ ID token đã xác minh. | `id` từ `/me`, lưu dạng chuỗi trong phạm vi Meta App ID. |
| Tên và ảnh nếu có | `name`, `picture` | `name`, `picture.data.url` |
| Email nếu có | `email`, `email_verified` và `hd` khi thuộc Google Workspace. | `email`, có thể vắng dù đã xin quyền. Graph API web không trả claim `email_verified` tương đương OIDC. |

Shop có thể chấp nhận email Google khi `email_verified=true` và địa chỉ là Gmail hoặc có claim `hd` đi kèm. Với email Google ngoài hai nhóm này hoặc email Facebook, dùng địa chỉ trả về để gợi ý và xác minh qua shop theo mục 1. [Google OIDC][google-oidc] · [Google Verify ID Token](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token) · [Meta Graph API][meta-graph] · [Đối chiếu Facebook qua AWS][aws-facebook]

## 3. Xử lý tài khoản xã hội và bảo mật

| Tình huống | Cách xử lý đề xuất |
| --- | --- |
| Định danh đã liên kết | Tra theo nhà cung cấp và ID, đăng nhập nếu `users.status = ACTIVE`. Email do nhà cung cấp đổi hoặc bỏ không ảnh hưởng tới `users.id`, lịch sử đơn và email đã xác minh của shop. |
| Lần đầu, email chưa được dùng | Tạo tài khoản `USER` và liên kết trong cùng giao dịch. Chỉ ghi email đã được xác minh theo mục 1–5. |
| Email trùng với tài khoản hiện có | Yêu cầu đăng nhập tài khoản shop đó rồi liên kết từ hồ sơ. Cấm tự ghép tài khoản theo email, kể cả email đã xác minh. Trả hướng dẫn chung để hạn chế lộ thông tin tài khoản. |
| Chủ động liên kết hoặc hủy liên kết | Xác thực lại và ràng buộc giao dịch liên kết với phiên và tài khoản theo mục 2. Từ chối nếu danh tính thuộc tài khoản khác. Khi hủy liên kết, kiểm tra trong cùng giao dịch để còn ít nhất một phương thức đăng nhập. |
| Thiếu email hoặc Facebook bị từ chối quyền `email` | Có thể cấp phiên sau khi xác minh ID. Trước checkout, yêu cầu bổ sung email đã xác minh. Nếu trùng địa chỉ, áp dụng quy tắc liên kết ở trên và giữ nguyên đơn, quyền của từng tài khoản. |
| Hủy hoặc callback lỗi | Quay về màn hình đăng nhập và giữ giỏ. Không tạo tài khoản, liên kết hoặc phiên mới. Dùng giao dịch mới khi thử lại. |
| Hai callback đồng thời | Dùng ràng buộc duy nhất trong mục 1. Hoàn tác giao dịch lỗi và đọc lại liên kết hợp lệ hoặc tiếp tục luồng xác minh/liên kết tùy xung đột. |
| Avatar thiếu, hết hạn hoặc lỗi | Dùng ảnh mặc định. Ưu tiên ảnh người dùng chọn. Bỏ URL ảnh cần token hoặc chứa dữ liệu nhạy cảm. Nếu lưu ảnh về server, giới hạn nguồn HTTPS tin cậy, định dạng, dung lượng và thời gian tải. |

**Bảo mật cấu hình.** Nạp Secret qua biến môi trường hoặc kho bí mật. File mẫu chỉ có tên biến. Loại query callback, code, secret, token và cookie khỏi log ứng dụng, proxy và dịch vụ theo dõi lỗi. Ghi mã lỗi đã lọc và mã yêu cầu. Bỏ token nhà cung cấp sau khi lấy hồ sơ nếu shop chỉ cần đăng nhập. Dùng HTTPS ở production, thư viện OIDC/OAuth và bảo vệ CSRF cho thao tác đổi dữ liệu. [OWASP OAuth2][owasp-oauth] · [OWASP Session Management][owasp-session]

## 4. Ca kiểm thử xác thực

| Ca thử | Kết quả mong đợi |
| --- | --- |
| Đăng ký chưa xác minh, mở lại liên kết đã dùng hoặc dùng liên kết hết hạn | Đăng ký đang chờ chưa có phiên người dùng. Liên kết đã dùng hoặc hết hạn không thể kích hoạt tài khoản hay cập nhật email. |
| Google/Facebook lần đầu, lần sau và hai callback cùng danh tính | Một liên kết cho một ID hợp lệ. Đăng nhập lại về cùng `users.id`. |
| Trùng email, thiếu email, từ chối quyền email | Trùng email đi qua xác thực tài khoản hiện có. Thiếu email cho phép bổ sung và xác minh trước checkout. |
| Người dùng hủy, callback sai URI, `state` đã dùng, token sai app hoặc hết hạn | Hiển thị lỗi theo tình huống, giữ lựa chọn mua và không phát sinh phiên hợp lệ mới. |
| Google trả `nonce` sai | Từ chối ID token. |
| Google PKCE có `code_verifier` thiếu hoặc sai | Đổi code thất bại. Backend dừng luồng xác thực. |
| Callback đến từ trình duyệt khác hoặc phiên liên kết đã đổi tài khoản | Từ chối giao dịch dù `state` trùng. |
| Tester Meta chưa nhận lời mời, tài khoản ngoài App roles trước và sau khi công khai | Xác định được lỗi quyền thử nghiệm. Sau khi công khai và đủ quyền, tài khoản ngoài App roles đăng nhập được. |
| Phiên quá hạn không hoạt động, quá hạn tối đa hoặc đã đăng xuất | Backend từ chối mã phiên cũ. Hạn tối đa áp dụng cả khi người dùng vẫn hoạt động. |
| Khóa tài khoản, đặt lại mật khẩu hoặc thử hủy phương thức đăng nhập cuối | Khóa/đặt lại thu hồi mọi phiên. Yêu cầu bỏ phương thức cuối bị từ chối. |

Thời hạn phiên, liên kết email và quy trình đặt lại mật khẩu là đề xuất. Cần kiểm tra tên miền và quyền công khai ứng dụng trên Meta.

[aws-facebook]: https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-social-idp-facebook.html
[google-oauth]: https://developers.google.com/identity/protocols/oauth2/web-server
[google-oidc]: https://developers.google.com/identity/openid-connect/openid-connect
[google-production]: https://developers.google.com/identity/protocols/oauth2/production-readiness/policy-compliance
[meta-flow]: https://developers.facebook.com/documentation/facebook-login/guides/advanced/manual-flow
[meta-graph]: https://developers.facebook.com/docs/graph-api/get-started/
[owasp-email]: https://cheatsheetseries.owasp.org/cheatsheets/Email_Validation_and_Verification_Cheat_Sheet.html
[owasp-oauth]: https://cheatsheetseries.owasp.org/cheatsheets/OAuth2_Cheat_Sheet.html
[owasp-session]: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html

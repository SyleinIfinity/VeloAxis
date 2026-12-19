# Terraform

`envs/dev` và `envs/demo` là hai root độc lập. Module tạo hạ tầng theo thông số được truyền vào. Các root hiện chỉ khai báo môi trường để CI kiểm tra cấu trúc; wiring tài nguyên phụ thuộc inventory GCP của từng môi trường. Cloud SQL, bucket và service account đang sử dụng cần được đưa vào state theo kế hoạch import trước khi Terraform quản lý.

Chạy `terraform fmt -check -recursive infrastructure/terraform` từ repo. Khởi tạo và validate module hoặc root tương ứng trước khi review một plan. Giá trị secret vẫn được nạp qua Secret Manager.


# HueBooks - Bookstore (React Static Version)

Đây là một dự án Single-Page Application (SPA) cho một nhà sách trực tuyến, được xây dựng hoàn toàn bằng React, TypeScript, và Tailwind CSS. Toàn bộ dữ liệu động được quản lý phía client và lưu trữ trong `localStorage`, không yêu cầu backend.

## Yêu cầu

- [Node.js](https://nodejs.org/) (phiên bản 18 trở lên)
- `npm` hoặc `yarn`

## Hướng dẫn chạy dự án

Dự án này được tạo bằng React và cần một môi trường phát triển để chạy.

1.  **Tải mã nguồn về:**
    Giải nén các file vào một thư mục trên máy tính của bạn.

2.  **Cài đặt các gói phụ thuộc:**
    Mở terminal trong thư mục dự án và chạy lệnh:
    ```bash
    npm install
    ```

3.  **Chạy server phát triển:**
    Sau khi cài đặt xong, chạy lệnh sau:
    ```bash
    npm start
    ```
    Lệnh này sẽ khởi động một server phát triển (thường là trên `http://localhost:3000`) và tự động mở trang web trong trình duyệt của bạn.

## QUAN TRỌNG: Cài đặt ảnh bìa sách

Dự án sử dụng các ảnh bìa sách được tham chiếu bằng đường dẫn tương đối. Vì mã nguồn được tạo ra không thể chứa file ảnh, bạn cần tự tạo chúng.

1.  Tạo một thư mục có tên `public` ở thư mục gốc của dự án.
2.  Bên trong `public`, tạo một thư mục con tên là `assets`.
3.  Bên trong `assets`, tạo một thư mục con tên là `images`.
    Cấu trúc cuối cùng sẽ là: `public/assets/images/`.
4.  Thêm các file ảnh bìa sách vào thư mục `images`. Tên file phải khớp với giá trị `coverImage` trong file `data/products.json`.

    Ví dụ một số tên file cần có:
    - `clean-code.jpg`
    - `designing-data-intensive.jpg`
    - `thinking-fast-and-slow.jpg`
    - `the-alchemist.jpg`
    - ... và các ảnh khác.

    *Bạn có thể tìm các ảnh này trên Google hoặc dùng bất kỳ ảnh placeholder nào miễn là tên file chính xác.*

## Tài khoản mẫu

-   **Admin:**
    -   Email: `admin@huebooks.vn`
    -   Mật khẩu: `Admin@122`
-   **User thường:**
    -   Email: `user@gmail.com`
    -   Mật khẩu: `User@122`

    *Lưu ý: Mật khẩu có yêu cầu validate cơ bản (ít nhất 8 ký tự, có chữ hoa, chữ thường và số).*

## Các tính năng chính

-   **SPA với Hash Routing:** Điều hướng giữa các trang mà không cần tải lại.
-   **Quản lý dữ liệu bằng localStorage:**
    -   **Sản phẩm:** Load dữ liệu gốc từ `data/products.json` và cho phép admin thêm/sửa/xoá (lưu vào localStorage).
    -   **Người dùng:** Đăng ký, đăng nhập và lưu phiên đăng nhập.
    -   **Giỏ hàng:** Trạng thái giỏ hàng được duy trì giữa các phiên.
    -   **Đơn hàng:** Lưu lại lịch sử đơn hàng đã đặt.
-   **Tìm kiếm & Lọc sản phẩm:** Tìm kiếm theo tên/tác giả và lọc theo thể loại, giá, sắp xếp.
-   **Giỏ hàng & Thanh toán:** Thêm/sửa/xoá sản phẩm, áp mã giảm giá, và quy trình thanh toán giả lập.
-   **Trang quản trị (Admin):** Thêm, sửa, xoá sách (ảnh bìa được lưu dưới dạng base64).

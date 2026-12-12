
class QRCodeApp {
    constructor() {
        this.currentImage = null;
        this.lastSettings = null;
        this.deferredPrompt = null;

        this.el = {
            content: document.getElementById("qrContent"),
            name: document.getElementById("qrName"),
            showNumber: document.getElementById("showNumber"),
            startNumber: document.getElementById("startNumber"),
            digitCount: document.getElementById("digitCount"),
            numberColor: document.getElementById("numberColor"),
            nameColor: document.getElementById("nameColor"),
            size: document.getElementById("qrSize"),
            preview: document.getElementById("preview"),
            status: document.getElementById("status"),
            create: document.getElementById("createBtn"),
            next: document.getElementById("nextBtn"),
            save: document.getElementById("saveBtn"),
            print: document.getElementById("printBtn"),
            install: document.getElementById("installBtn")
        };

        this.bindEvents();
        this.registerServiceWorker();
        this.setupInstall();
    }

    bindEvents() {
        this.el.create.addEventListener("click", () => {
            this.generateQR();
        });

        this.el.next.addEventListener("click", () => {
            this.generateNext();
        });

        this.el.save.addEventListener("click", () => {
            this.savePNG();
        });

        this.el.print.addEventListener("click", () => {
            this.printQR();
        });

        const controls = [
            this.el.content,
            this.el.name,
            this.el.showNumber,
            this.el.startNumber,
            this.el.digitCount,
            this.el.numberColor,
            this.el.nameColor,
            this.el.size
        ];

        controls.forEach(control => {
            control.addEventListener("input", () => {
                this.invalidatePreview();
            });

            control.addEventListener("change", () => {
                this.invalidatePreview();
            });
        });
    }

    invalidatePreview() {
        this.el.status.textContent =
            "Thông tin đã thay đổi. Hãy tạo lại QR.";

        this.el.status.style.color = "#b45309";
    }

    getSettings() {
        const content = this.el.content.value.trim();
        const name = this.el.name.value.trim();

        if (!content) {
            throw new Error("Vui lòng nhập nội dung QR Code.");
        }

        const start = Number(this.el.startNumber.value);
        const digits = Number(this.el.digitCount.value);
        const size = Number(this.el.size.value);

        if (
            !Number.isInteger(start) ||
            start < 0 ||
            start > 999999999
        ) {
            throw new Error("Số bắt đầu phải từ 0 đến 999999999.");
        }

        if (
            !Number.isInteger(digits) ||
            digits < 1 ||
            digits > 9
        ) {
            throw new Error("Số chữ số phải từ 1 đến 9.");
        }

        if (![200, 300, 400, 500].includes(size)) {
            throw new Error("Kích thước QR không hợp lệ.");
        }

        return {
            content,
            name,
            enabled: this.el.showNumber.checked,
            start,
            digits,
            size,
            numberColor: this.el.numberColor.value,
            nameColor: this.el.nameColor.value
        };
    }

    async createQRCode(settings) {
        if (typeof QRCode === "undefined") {
            throw new Error(
                "Không tìm thấy thư viện QR. Hãy kiểm tra file qrcode.min.js."
            );
        }

        const temp = document.createElement("div");

        temp.style.position = "fixed";
        temp.style.left = "-10000px";
        temp.style.top = "0";
        temp.style.visibility = "hidden";

        document.body.appendChild(temp);

        try {
            new QRCode(temp, {
                text: settings.content,
                width: settings.size,
                height: settings.size,
                colorDark: "#000000",
                colorLight: "#ffffff",
                correctLevel:
                    QRCode.CorrectLevel.H
            });

            // Chờ thư viện tạo canvas hoặc ảnh QR.
            let qrSource = null;

            for (let i = 0; i < 30; i++) {
                qrSource = temp.querySelector("canvas");

                if (qrSource) {
                    break;
                }

                const img = temp.querySelector("img");

                if (img && img.complete && img.naturalWidth > 0) {
                    qrSource = img;
                    break;
                }

                await new Promise(resolve =>
                    setTimeout(resolve, 50)
                );
            }

            if (!qrSource) {
                throw new Error("Không thể tạo hình ảnh QR Code.");
            }

            if (qrSource instanceof HTMLImageElement) {
                if (!qrSource.complete) {
                    await new Promise((resolve, reject) => {
                        qrSource.onload = resolve;
                        qrSource.onerror = reject;
                    });
                }
            }

            const sourceWidth =
                qrSource instanceof HTMLCanvasElement
                    ? qrSource.width
                    : qrSource.naturalWidth;

            const sourceHeight =
                qrSource instanceof HTMLCanvasElement
                    ? qrSource.height
                    : qrSource.naturalHeight;

            if (!sourceWidth || !sourceHeight) {
                throw new Error("Hình ảnh QR không hợp lệ.");
            }

            return this.composeImage(
                qrSource,
                settings,
                sourceWidth,
                sourceHeight
            );

        } finally {
            temp.remove();
        }
    }

    composeImage(qrSource, settings, sourceWidth, sourceHeight) {
        const size = settings.size;

        const margin = Math.max(20, Math.round(size / 15));
        const textHeight = Math.max(35, Math.round(size / 9));
        const fontSize = Math.max(16, Math.round(size / 18));

        const sequenceText = String(settings.start)
            .padStart(settings.digits, "0");

        const topHeight = settings.enabled ? textHeight : 0;
        const bottomHeight = settings.name ? textHeight : 0;

        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");

        ctx.font = `bold ${fontSize}px Arial`;

        const sequenceWidth = settings.enabled
            ? ctx.measureText(sequenceText).width
            : 0;

        const nameWidth = settings.name
            ? ctx.measureText(settings.name).width
            : 0;

        const width = Math.ceil(
            Math.max(
                size,
                sequenceWidth,
                nameWidth
            ) + margin * 2
        );

        const height =
            margin * 2 +
            topHeight +
            size +
            bottomHeight;

        canvas.width = width;
        canvas.height = height;

        // Nền trắng.
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);

        // Số thứ tự phía trên QR.
        if (settings.enabled) {
            ctx.fillStyle = settings.numberColor;
            ctx.font = `bold ${fontSize}px Arial`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";

            ctx.fillText(
                sequenceText,
                width / 2,
                margin / 2 + textHeight / 2
            );
        }

        // QR Code.
        const qrX = (width - size) / 2;
        const qrY = margin + topHeight;

        ctx.imageSmoothingEnabled = false;

        ctx.drawImage(
            qrSource,
            0,
            0,
            sourceWidth,
            sourceHeight,
            qrX,
            qrY,
            size,
            size
        );

        // Tên phía dưới QR.
        if (settings.name) {
            ctx.fillStyle = settings.nameColor;
            ctx.font = `bold ${fontSize}px Arial`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";

            ctx.fillText(
                settings.name,
                width / 2,
                margin + topHeight + size + textHeight / 2
            );
        }

        return canvas;
    }

    async generateQR() {
        try {
            const settings = this.getSettings();

            this.el.status.textContent = "Đang tạo QR Code...";
            this.el.status.style.color = "#2563eb";

            const image = await this.createQRCode(settings);

            this.currentImage = image;
            this.lastSettings = JSON.stringify(settings);

            this.el.preview.replaceChildren(image);

            this.el.status.textContent =
                "Đã tạo QR Code thành công.";

            this.el.status.style.color = "#15803d";

            return true;

        } catch (error) {
            this.el.status.textContent = error.message;
            this.el.status.style.color = "#dc2626";

            alert(error.message);

            return false;
        }
    }

    isPreviewCurrent() {
        try {
            return (
                this.currentImage !== null &&
                this.lastSettings ===
                    JSON.stringify(this.getSettings())
            );
        } catch {
            return false;
        }
    }

    async ensureCurrent() {
        if (!this.isPreviewCurrent()) {
            return await this.generateQR();
        }

        return true;
    }

    async generateNext() {
        if (!(await this.ensureCurrent())) {
            return;
        }

        if (this.el.showNumber.checked) {
            const current = Number(this.el.startNumber.value);

            if (current >= 999999999) {
                alert("Đã đạt giới hạn số thứ tự.");
                return;
            }

            this.el.startNumber.value = current + 1;
        }

        await this.generateQR();
    }

    suggestedFilename() {
        const settings = this.getSettings();

        const sequence = settings.enabled
            ? String(settings.start).padStart(settings.digits, "0")
            : "";

        const safeName = settings.name.replace(
            /[<>:"/\\|?*]/g,
            "_"
        );

        const filename = [sequence, safeName]
            .filter(Boolean)
            .join("_");

        return filename || "QRCode";
    }

    async savePNG() {
        if (!(await this.ensureCurrent())) {
            return;
        }

        try {
            const filename = this.suggestedFilename();

            const link = document.createElement("a");

            link.download = filename + ".png";
            link.href = this.currentImage.toDataURL("image/png");

            document.body.appendChild(link);
            link.click();
            link.remove();

            this.el.status.textContent =
                "Đã tải ảnh PNG thành công.";

            this.el.status.style.color = "#15803d";

        } catch (error) {
            alert("Không thể lưu ảnh: " + error.message);
        }
    }

    async printQR() {
        // Mở cửa sổ ngay trong thao tác click để tránh bị chặn.
        const printWindow = window.open("", "_blank");

        if (!printWindow) {
            alert(
                "Trình duyệt đã chặn cửa sổ in. " +
                "Hãy cho phép cửa sổ bật lên rồi thử lại."
            );
            return;
        }

        if (!(await this.ensureCurrent())) {
            printWindow.close();
            return;
        }

        try {
            const imageURL =
                this.currentImage.toDataURL("image/png");

            printWindow.document.open();

            printWindow.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <title>Print QR Code</title>
                    <style>
                        body {
                            margin: 0;
                            padding: 15px;
                            text-align: center;
                        }

                        img {
                            max-width: 100%;
                            height: auto;
                        }

                        @media print {
                            body {
                                padding: 0;
                            }
                        }
                    </style>
                </head>
                <body>
                    <img id="printImage" src="${imageURL}">
                    <script>
                        const image = document.getElementById("printImage");

                        image.onload = () => {
                            window.focus();
                            window.print();
                        };
                    <\/script>
                </body>
                </html>
            `);

            printWindow.document.close();

            this.el.status.textContent =
                "Đã mở cửa sổ in QR Code.";

            this.el.status.style.color = "#15803d";

        } catch (error) {
            printWindow.close();
            alert("Không thể in QR: " + error.message);
        }
    }

    setupInstall() {
        window.addEventListener("beforeinstallprompt", event => {
            event.preventDefault();

            this.deferredPrompt = event;
            this.el.install.hidden = false;
        });

        this.el.install.addEventListener("click", async () => {
            if (!this.deferredPrompt) {
                alert(
                    "Hãy sử dụng menu trình duyệt để cài đặt ứng dụng."
                );
                return;
            }

            this.deferredPrompt.prompt();

            await this.deferredPrompt.userChoice;

            this.deferredPrompt = null;
            this.el.install.hidden = true;
        });

        window.addEventListener("appinstalled", () => {
            this.el.install.hidden = true;
            this.el.status.textContent =
                "Ứng dụng đã được cài đặt.";
        });
    }

    async registerServiceWorker() {
        if ("serviceWorker" in navigator) {
            try {
                await navigator.serviceWorker.register("./sw.js");
            } catch (error) {
                console.error(
                    "Không thể đăng ký Service Worker:",
                    error
                );
            }
        }
    }
}

document.addEventListener("DOMContentLoaded", () => {
    window.qrApp = new QRCodeApp();
});

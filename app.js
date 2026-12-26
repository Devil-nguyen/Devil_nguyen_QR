const $ = (id) => document.getElementById(id);

let currentNumber = 1;
let currentCanvas = null;
let installPrompt = null;

function getSettings() {
    const content = $("qrContent").value.trim();

    if (!content) {
        alert("Vui lòng nhập nội dung QR.");
        return null;
    }

    const start = Number.parseInt($("startNumber").value, 10);
    const digits = Number.parseInt($("digitCount").value, 10);
    const size = Number.parseInt($("qrSize").value, 10);

    if (!Number.isInteger(start) || start < 0) {
        alert("Số bắt đầu phải là số nguyên không âm.");
        return null;
    }

    if (!Number.isInteger(digits) || digits < 1 || digits > 9) {
        alert("Số chữ số phải nằm trong khoảng 1 đến 9.");
        return null;
    }

    if (start > 999999999) {
        alert("Số bắt đầu không được vượt quá 999999999.");
        return null;
    }

    return {
        content,
        name: $("qrName").value.trim(),
        showNumber: $("showNumber").checked,
        digits,
        size,
        numberColor: $("numberColor").value,
        nameColor: $("nameColor").value
    };
}

function formatNumber(number, digits) {
    return String(number).padStart(digits, "0");
}

function fitText(ctx, text, maxWidth, initialSize, minSize) {
    let size = initialSize;

    ctx.font = `bold ${size}px Arial`;

    while (ctx.measureText(text).width > maxWidth && size > minSize) {
        size -= 1;
        ctx.font = `bold ${size}px Arial`;
    }

    return size;
}

function drawText(ctx, text, x, y, maxWidth, color, initialSize) {
    if (!text) return;

    const size = fitText(ctx, text, maxWidth, initialSize, 12);

    ctx.font = `bold ${size}px Arial`;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y, maxWidth);
}

function makeQR(settings, number) {
    return new Promise((resolve, reject) => {
        const temp = document.createElement("div");

        temp.style.position = "absolute";
        temp.style.left = "-10000px";
        temp.style.top = "0";

        document.body.appendChild(temp);

        try {
            new QRCode(temp, {
                text: settings.content,
                width: settings.size,
                height: settings.size,
                colorDark: "#000000",
                colorLight: "#ffffff",
                correctLevel: QRCode.CorrectLevel.H
            });
        } catch (error) {
            temp.remove();
            reject(error);
            return;
        }

        let attempts = 0;

        function checkQR() {
            const qrCanvas = temp.querySelector("canvas");
            const qrImage = temp.querySelector("img");

            if (qrCanvas && qrCanvas.width > 0) {
                finish(qrCanvas);
                return;
            }

            if (qrImage && qrImage.complete && qrImage.naturalWidth > 0) {
                const canvas = document.createElement("canvas");
                canvas.width = settings.size;
                canvas.height = settings.size;

                const ctx = canvas.getContext("2d");
                ctx.drawImage(qrImage, 0, 0, settings.size, settings.size);

                finish(canvas);
                return;
            }

            attempts++;

            if (attempts > 50) {
                temp.remove();
                reject(new Error("Không thể tạo mã QR."));
                return;
            }

            setTimeout(checkQR, 100);
        }

        function finish(qrCanvas) {
            const topSpace = settings.showNumber ? 55 : 15;
            const bottomSpace = settings.name ? 65 : 15;
            const margin = 20;

            const output = document.createElement("canvas");
            output.width = settings.size + margin * 2;
            output.height = topSpace + settings.size + bottomSpace;

            const ctx = output.getContext("2d");

            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, output.width, output.height);

            const centerX = output.width / 2;

            if (settings.showNumber) {
                const numberText = formatNumber(number, settings.digits);

                drawText(
                    ctx,
                    numberText,
                    centerX,
                    topSpace / 2,
                    output.width - 20,
                    settings.numberColor,
                    30
                );
            }

            ctx.drawImage(
                qrCanvas,
                margin,
                topSpace,
                settings.size,
                settings.size
            );

            if (settings.name) {
                drawText(
                    ctx,
                    settings.name,
                    centerX,
                    topSpace + settings.size + bottomSpace / 2,
                    output.width - 20,
                    settings.nameColor,
                    26
                );
            }

            temp.remove();
            resolve(output);
        }

        setTimeout(checkQR, 100);
    });
}

async function generateQR(number) {
    const settings = getSettings();
    if (!settings) return false;

    $("createBtn").disabled = true;
    $("nextBtn").disabled = true;

    try {
        const canvas = await makeQR(settings, number);

        currentCanvas = canvas;
        currentNumber = number;

        const preview = $("preview");
        preview.innerHTML = "";
        preview.appendChild(canvas);

        return true;
    } catch (error) {
        console.error(error);
        alert("Tạo QR thất bại. Vui lòng kiểm tra thư viện qrcode.min.js.");
        return false;
    } finally {
        $("createBtn").disabled = false;
        $("nextBtn").disabled = false;
    }
}

$("createBtn").addEventListener("click", async () => {
    const start = Number.parseInt($("startNumber").value, 10);

    if (!Number.isInteger(start) || start < 0) {
        alert("Số bắt đầu không hợp lệ.");
        return;
    }

    await generateQR(start);
});

$("nextBtn").addEventListener("click", async () => {
    const settings = getSettings();
    if (!settings) return;

    const nextNumber = currentCanvas
        ? currentNumber + 1
        : Number.parseInt($("startNumber").value, 10);

    await generateQR(nextNumber);
});

$("saveBtn").addEventListener("click", () => {
    if (!currentCanvas) {
        alert("Vui lòng tạo QR trước.");
        return;
    }

    const link = document.createElement("a");
    link.download = `QR_${formatNumber(currentNumber, 3)}.png`;
    link.href = currentCanvas.toDataURL("image/png");
    link.click();
});

$("printBtn").addEventListener("click", () => {
    if (!currentCanvas) {
        alert("Vui lòng tạo QR trước.");
        return;
    }

    const image = currentCanvas.toDataURL("image/png");
    const printWindow = window.open("", "_blank");

    if (!printWindow) {
        alert("Trình duyệt đang chặn cửa sổ in. Hãy cho phép mở cửa sổ mới.");
        return;
    }

    printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Print QR</title>
            <style>
                body {
                    margin: 0;
                    padding: 20px;
                    text-align: center;
                }
                img {
                    max-width: 100%;
                    height: auto;
                }
                @media print {
                    body { padding: 0; }
                }
            </style>
        </head>
        <body>
            <img src="${image}" onload="window.print()">
        </body>
        </html>
    `);

    printWindow.document.close();
});

// Nút cài đặt ứng dụng trên Android/Chrome
window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    $("installBtn").hidden = false;
});

$("installBtn").addEventListener("click", async () => {
    if (!installPrompt) return;

    installPrompt.prompt();
    await installPrompt.userChoice;

    installPrompt = null;
    $("installBtn").hidden = true;
});

// Đăng ký Service Worker để hỗ trợ chạy offline
if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("./sw.js")
            .catch(error => console.error("Service Worker:", error));
    });
}


/* Bộ quét đa định dạng QR + barcode. */
let zxingReader = null;
let cameraControls = null;
let currentFacingMode = "environment";
let activeImageUrl = null;

function scannerStatus(message) {
    const status = $("scanStatus");
    const cameraStatus = $("cameraStatus");
    if (status) status.textContent = message;
    if (cameraStatus) cameraStatus.textContent = message;
}

function getMultiFormatReader() {
    if (!window.ZXingBrowser || !window.ZXingBrowser.BrowserMultiFormatReader) {
        throw new Error("Không tải được ZXing. Kiểm tra kết nối Internet rồi tải lại trang.");
    }
    if (!zxingReader) {
        const Z = window.ZXingBrowser;
        const hints = new Map();
        if (Z.DecodeHintType && Z.BarcodeFormat) {
            hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [
                Z.BarcodeFormat.QR_CODE,
                Z.BarcodeFormat.EAN_13,
                Z.BarcodeFormat.EAN_8,
                Z.BarcodeFormat.UPC_A,
                Z.BarcodeFormat.UPC_E,
                Z.BarcodeFormat.CODE_128,
                Z.BarcodeFormat.CODE_39,
                Z.BarcodeFormat.CODE_93,
                Z.BarcodeFormat.ITF,
                Z.BarcodeFormat.CODABAR,
                Z.BarcodeFormat.DATA_MATRIX,
                Z.BarcodeFormat.PDF_417,
                Z.BarcodeFormat.AZTEC
            ].filter(Boolean));
            if (Z.DecodeHintType.TRY_HARDER) {
                hints.set(Z.DecodeHintType.TRY_HARDER, true);
            }
        }
        zxingReader = new Z.BrowserMultiFormatReader(hints, {
            delayBetweenScanAttempts: 120,
            delayBetweenScanSuccess: 250
        });
    }
    return zxingReader;
}

function stopScannerCamera() {
    if (cameraControls) {
        try { cameraControls.stop(); } catch (_) {}
        cameraControls = null;
    }
    const video = $("cameraVideo");
    if (video && video.srcObject) {
        video.srcObject.getTracks().forEach(track => track.stop());
        video.srcObject = null;
    }
    $("cameraModal").hidden = true;
}

function showScannerResult(result) {
    $("scanResultText").value = result.getText();
    $("scanResult").hidden = false;
    const format = result.getBarcodeFormat ? result.getBarcodeFormat() : "";
    scannerStatus(format ? `Đã nhận diện: ${format}` : "Đã nhận diện thành công.");
    stopScannerCamera();
}

$("chooseImageBtn").addEventListener("click", () => {
    // Không có thuộc tính capture: trình duyệt mở bộ chọn tệp/thư viện ảnh.
    const picker = $("imageInput");
    picker.value = "";
    picker.click();
});

$("imageInput").addEventListener("change", async event => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    $("scanResult").hidden = true;
    scannerStatus(`Đang đọc ảnh: ${file.name}`);
    try {
        const reader = getMultiFormatReader();
        if (activeImageUrl) URL.revokeObjectURL(activeImageUrl);
        activeImageUrl = URL.createObjectURL(file);
        const image = new Image();
        image.decoding = "async";
        image.src = activeImageUrl;
        await image.decode();

        // First use ZXing multi-format decoder with TRY_HARDER and barcode formats.
        let result = null;
        try {
            result = await reader.decodeFromImageElement(image);
        } catch (_) {}

        // Native BarcodeDetector fallback on browsers that implement it.
        if (!result && "BarcodeDetector" in window) {
            const supported = await window.BarcodeDetector.getSupportedFormats().catch(() => []);
            const wanted = ["qr_code","ean_13","ean_8","upc_a","upc_e","code_128","code_39","code_93","itf","codabar","data_matrix","pdf417","aztec"];
            const formats = wanted.filter(f => supported.includes(f));
            if (formats.length) {
                const detector = new window.BarcodeDetector({ formats });
                const hits = await detector.detect(image);
                if (hits.length) {
                    $("scanResultText").value = hits[0].rawValue;
                    $("scanResult").hidden = false;
                    scannerStatus(`Đã nhận diện: ${hits[0].format}`);
                    return;
                }
            }
        }

        if (result) {
            showScannerResult(result);
        } else {
            scannerStatus("Không tìm thấy QR hoặc mã vạch. Hãy thử ảnh rõ hơn, đủ sáng, chụp thẳng và không cắt mất hai đầu mã.");
        }
    } catch (error) {
        console.error("Image scan error:", error);
        scannerStatus(error.message || "Không thể đọc ảnh này. Hãy chọn ảnh JPG, PNG hoặc WEBP.");
    } finally {
        event.target.value = "";
    }
});

async function startScannerCamera() {
    $("scanResult").hidden = true;
    $("cameraModal").hidden = false;
    $("cameraStatus").textContent = "Đang mở camera...";
    try {
        const reader = getMultiFormatReader();
        cameraControls = await reader.decodeFromVideoDevice(
            undefined,
            $("cameraVideo"),
            result => { if (result) showScannerResult(result); }
        );
        $("cameraStatus").textContent = "Đưa QR hoặc mã vạch vào khung hình. Giữ mã đủ sáng và rõ nét.";
    } catch (error) {
        console.error("Camera error:", error);
        $("cameraStatus").textContent = "Không mở được camera. Hãy cấp quyền camera và dùng website qua HTTPS.";
    }
}

$("openCameraBtn").addEventListener("click", startScannerCamera);
$("closeCameraBtn").addEventListener("click", stopScannerCamera);
$("cameraModal").addEventListener("click", event => {
    if (event.target === $("cameraModal")) stopScannerCamera();
});

$("switchCameraBtn").addEventListener("click", async () => {
    currentFacingMode = currentFacingMode === "environment" ? "user" : "environment";
    stopScannerCamera();
    $("cameraModal").hidden = false;
    try {
        const reader = getMultiFormatReader();
        cameraControls = await reader.decodeFromVideoDevice(
            undefined,
            $("cameraVideo"),
            result => { if (result) showScannerResult(result); },
            { video: { facingMode: { ideal: currentFacingMode } } }
        );
        $("cameraStatus").textContent = "Đã đổi camera. Đưa mã vào khung hình.";
    } catch (error) {
        console.error("Switch camera:", error);
        $("cameraStatus").textContent = "Thiết bị không hỗ trợ đổi camera hoặc chưa cấp quyền.";
    }
});

$("copyResultBtn").addEventListener("click", async () => {
    const value = $("scanResultText").value;
    if (!value) return;
    try {
        await navigator.clipboard.writeText(value);
        $("copyResultBtn").textContent = "ĐÃ SAO CHÉP";
        setTimeout(() => $("copyResultBtn").textContent = "SAO CHÉP KẾT QUẢ", 1500);
    } catch (_) {
        $("scanResultText").select();
        document.execCommand("copy");
        scannerStatus("Đã sao chép kết quả.");
    }
});

document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopScannerCamera();
});

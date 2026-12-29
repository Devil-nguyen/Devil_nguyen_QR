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
    if (!Number.isInteger(number) || number < 0 || number > 999999999) {
        alert("Số thứ tự đã vượt giới hạn 0 đến 999999999.");
        return false;
    }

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


/* Scanner V7: ZXing multi-format, continuous scan, image decode, history, torch and zoom. */
let zxingReader = null;
let cameraControls = null;
let cameraTrack = null;
let activeImageUrl = null;
let torchEnabled = false;
let lastScannedValue = "";
let lastScannedAt = 0;

const SCAN_HISTORY_KEY = "devil-nguyen-qr-scan-history-v7";
const SCAN_HISTORY_LIMIT = 30;

function scannerStatus(message) {
    const el = $("scanStatus");
    if (el) el.textContent = message;
}
function cameraStatus(message) {
    const el = $("cameraStatus");
    if (el) el.textContent = message;
}
function getMultiFormatReader() {
    const Z = window.ZXingBrowser;
    if (!Z || !Z.BrowserMultiFormatReader) {
        throw new Error("Không tải được thư viện ZXing. Hãy kiểm tra kết nối Internet rồi tải lại trang.");
    }
    if (!zxingReader) {
        const hints = new Map();
        if (Z.DecodeHintType && Z.BarcodeFormat) {
            const formats = [
                "QR_CODE", "EAN_13", "EAN_8", "UPC_A", "UPC_E",
                "CODE_128", "CODE_39", "CODE_93", "ITF", "CODABAR",
                "DATA_MATRIX", "PDF_417", "AZTEC"
            ].map(name => Z.BarcodeFormat[name]).filter(Boolean);
            hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, formats);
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
function readHistory() {
    try {
        const value = JSON.parse(localStorage.getItem(SCAN_HISTORY_KEY) || "[]");
        return Array.isArray(value) ? value : [];
    } catch (_) {
        return [];
    }
}
function renderHistory() {
    const host = $("scanHistory");
    if (!host) return;
    const items = readHistory();
    host.replaceChildren();
    if (!items.length) {
        const empty = document.createElement("p");
        empty.className = "history-empty";
        empty.textContent = "Chưa có dữ liệu.";
        host.appendChild(empty);
        return;
    }
    items.forEach(item => {
        const row = document.createElement("div");
        row.className = "history-item";

        const info = document.createElement("div");
        info.className = "history-info";

        const value = document.createElement("div");
        value.className = "history-value";
        value.textContent = item.text;

        const meta = document.createElement("small");
        meta.textContent = `${item.format || "Mã vạch"} · ${item.time || ""}`;
        info.append(value, meta);

        const copy = document.createElement("button");
        copy.type = "button";
        copy.className = "history-copy";
        copy.textContent = "COPY";
        copy.addEventListener("click", () => copyText(item.text));

        row.append(info, copy);
        host.appendChild(row);
    });
}
function saveHistory(text, format) {
    const items = readHistory();
    const now = Date.now();

    // Ignore the same code repeatedly detected in adjacent camera frames.
    if (items[0] && items[0].text === text && now - (items[0].stamp || 0) < 1800) {
        return;
    }
    items.unshift({
        text,
        format: String(format || "Mã vạch"),
        time: new Date(now).toLocaleString("vi-VN"),
        stamp: now
    });
    try {
        localStorage.setItem(SCAN_HISTORY_KEY, JSON.stringify(items.slice(0, SCAN_HISTORY_LIMIT)));
    } catch (error) {
        console.warn("Không thể lưu lịch sử quét:", error);
    }
    renderHistory();
}
async function copyText(value) {
    if (!value) return;
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(value);
        } else {
            const temporary = document.createElement("textarea");
            temporary.value = value;
            temporary.style.position = "fixed";
            temporary.style.opacity = "0";
            document.body.appendChild(temporary);
            temporary.select();
            const copied = document.execCommand("copy");
            temporary.remove();
            if (!copied) throw new Error("Trình duyệt không cho phép sao chép.");
        }
        scannerStatus("Đã sao chép kết quả.");
    } catch (error) {
        scannerStatus("Không thể sao chép tự động. Hãy chọn nội dung và sao chép thủ công.");
    }
}
function showScannerResult(result, source) {
    let value = "";
    let format = "Mã vạch";
    try {
        value = typeof result.getText === "function" ? result.getText() : (result.rawValue || "");
        if (typeof result.getBarcodeFormat === "function") {
            format = result.getBarcodeFormat();
        } else if (result.format) {
            format = result.format;
        }
    } catch (_) {}
    if (!value) return;

    const now = Date.now();
    if (value === lastScannedValue && now - lastScannedAt < 1300) return;
    lastScannedValue = value;
    lastScannedAt = now;

    $("scanResultText").value = value;
    $("scanResult").hidden = false;
    scannerStatus(`Đã nhận diện: ${format}`);
    saveHistory(value, format);

    if (navigator.vibrate) {
        try { navigator.vibrate(100); } catch (_) {}
    }

    // Continuous mode leaves the stream active. Single mode stops after one result.
    if (source === "camera" && !$("continuousScan").checked) {
        stopScannerCamera();
    }
}
function explainCameraError(error) {
    const name = error && error.name;
    if (!window.isSecureContext) {
        return "Camera chỉ hoạt động trên HTTPS hoặc localhost. Hãy mở ứng dụng bằng đường dẫn HTTPS.";
    }
    if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
        return "Bạn chưa cấp quyền camera hoặc đã từ chối quyền. Hãy mở quyền Camera trong cài đặt trình duyệt rồi thử lại.";
    }
    if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        return "Không tìm thấy camera trên thiết bị.";
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
        return "Camera đang được ứng dụng khác sử dụng hoặc không thể khởi động. Hãy đóng ứng dụng đang dùng camera.";
    }
    if (name === "OverconstrainedError") {
        return "Camera không hỗ trợ cấu hình được yêu cầu. Hãy thử đổi camera.";
    }
    return `Không mở được camera (${name || "lỗi"}). ${error && error.message ? error.message : "Hãy kiểm tra quyền camera."}`;
}
function resetCameraFeatures() {
    cameraTrack = null;
    torchEnabled = false;
    $("torchBtn").disabled = true;
    $("torchBtn").textContent = "FLASH: KHÔNG HỖ TRỢ";
    $("zoomRange").disabled = true;
    $("zoomRange").min = 1;
    $("zoomRange").max = 1;
    $("zoomRange").value = 1;
}
async function configureCameraFeatures() {
    const video = $("cameraVideo");
    const stream = video.srcObject;
    cameraTrack = stream && stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
    torchEnabled = false;

    const torchButton = $("torchBtn");
    const zoom = $("zoomRange");

    if (!cameraTrack || typeof cameraTrack.getCapabilities !== "function") {
        torchButton.disabled = true;
        torchButton.textContent = "FLASH: KHÔNG HỖ TRỢ";
        zoom.disabled = true;
        return;
    }

    let capabilities = {};
    let settings = {};
    try {
        capabilities = cameraTrack.getCapabilities();
        settings = cameraTrack.getSettings ? cameraTrack.getSettings() : {};
    } catch (_) {}

    if (capabilities.torch) {
        torchButton.disabled = false;
        torchButton.textContent = "BẬT FLASH";
    } else {
        torchButton.disabled = true;
        torchButton.textContent = "FLASH: KHÔNG HỖ TRỢ";
    }

    if (capabilities.zoom) {
        zoom.min = capabilities.zoom.min || 1;
        zoom.max = capabilities.zoom.max || 1;
        zoom.step = capabilities.zoom.step || 0.1;
        zoom.value = Math.min(
            Number(zoom.max),
            Math.max(Number(zoom.min), Number(settings.zoom || zoom.min))
        );
        zoom.disabled = Number(zoom.max) <= Number(zoom.min);
    } else {
        zoom.disabled = true;
    }
}
function stopScannerCamera() {
    if (cameraControls) {
        try { cameraControls.stop(); } catch (_) {}
        cameraControls = null;
    }
    const video = $("cameraVideo");
    if (video && video.srcObject) {
        try { video.srcObject.getTracks().forEach(track => track.stop()); } catch (_) {}
        video.srcObject = null;
    }
    if (video) {
        try { video.pause(); } catch (_) {}
    }
    resetCameraFeatures();
    $("cameraModal").hidden = true;
}
async function startScannerCamera(deviceId) {
    $("scanResult").hidden = true;
    $("cameraModal").hidden = false;
    cameraStatus("Đang xin quyền và khởi động camera...");
    try {
        const reader = getMultiFormatReader();
        // ZXing Browser 0.1.5 signature: (deviceId, videoElement, callback).
        cameraControls = await reader.decodeFromVideoDevice(
            deviceId || undefined,
            $("cameraVideo"),
            result => {
                if (result) showScannerResult(result, "camera");
            }
        );
        const video = $("cameraVideo");
        if (video.srcObject && video.readyState < 2) {
            await new Promise(resolve => {
                video.onloadedmetadata = () => resolve();
                setTimeout(resolve, 1500);
            });
        }
        await configureCameraFeatures();
        cameraStatus("Đưa QR hoặc mã vạch vào khung hình. Quét liên tục đang bật nếu được chọn.");
    } catch (error) {
        console.error("Camera error:", error);
        cameraStatus(explainCameraError(error));
        stopScannerCamera();
        $("cameraModal").hidden = false;
        cameraStatus(explainCameraError(error));
    }
}

$("chooseImageBtn").addEventListener("click", () => {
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
        if (typeof image.decode === "function") {
            await image.decode();
        } else {
            await new Promise((resolve, reject) => {
                image.onload = resolve;
                image.onerror = () => reject(new Error("Không mở được tệp ảnh."));
            });
        }

        let result = null;
        try {
            result = await reader.decodeFromImageElement(image);
        } catch (_) {
            // Continue to native BarcodeDetector fallback when available.
        }

        if (result) {
            showScannerResult(result, "image");
            return;
        }

        if ("BarcodeDetector" in window) {
            const supported = await window.BarcodeDetector.getSupportedFormats().catch(() => []);
            const wanted = [
                "qr_code", "ean_13", "ean_8", "upc_a", "upc_e",
                "code_128", "code_39", "code_93", "itf", "codabar",
                "data_matrix", "pdf417", "aztec"
            ];
            const formats = wanted.filter(format => supported.includes(format));
            if (formats.length) {
                const detector = new window.BarcodeDetector({ formats });
                const hits = await detector.detect(image);
                if (hits.length) {
                    showScannerResult(hits[0], "image");
                    return;
                }
            }
        }
        scannerStatus("Không tìm thấy mã trong ảnh. Hãy chọn ảnh rõ nét, đủ sáng và không cắt mất mã.");
    } catch (error) {
        console.error("Image scan error:", error);
        scannerStatus(`Không thể đọc ảnh: ${error.message || "Định dạng ảnh không được hỗ trợ."}`);
    } finally {
        event.target.value = "";
    }
});

$("openCameraBtn").addEventListener("click", () => {
    lastScannedValue = "";
    lastScannedAt = 0;
    startScannerCamera();
});
$("closeCameraBtn").addEventListener("click", stopScannerCamera);
$("cameraModal").addEventListener("click", event => {
    if (event.target === $("cameraModal")) stopScannerCamera();
});
$("switchCameraBtn").addEventListener("click", async () => {
    const button = $("switchCameraBtn");
    button.disabled = true;
    try {
        const reader = getMultiFormatReader();
        const devices = await reader.listVideoInputDevices();
        if (!devices.length) throw new Error("Không tìm thấy camera.");

        const currentId = cameraTrack && cameraTrack.getSettings
            ? cameraTrack.getSettings().deviceId
            : "";
        let nextDevice = devices.find(device => device.deviceId !== currentId);

        // Prefer a rear/environment camera when the device exposes labels.
        if (!currentId) {
            nextDevice = devices.find(device => /back|rear|environment|sau/i.test(device.label)) || devices[0];
        }
        if (!nextDevice) nextDevice = devices[0];

        stopScannerCamera();
        await startScannerCamera(nextDevice.deviceId);
    } catch (error) {
        cameraStatus(error.message || "Không thể đổi camera trên thiết bị này.");
    } finally {
        button.disabled = false;
    }
});
$("torchBtn").addEventListener("click", async () => {
    if (!cameraTrack) return;
    try {
        const nextState = !torchEnabled;
        await cameraTrack.applyConstraints({ advanced: [{ torch: nextState }] });
        torchEnabled = nextState;
        $("torchBtn").textContent = torchEnabled ? "TẮT FLASH" : "BẬT FLASH";
    } catch (error) {
        console.warn("Flash is not supported by this camera:", error);
        $("torchBtn").disabled = true;
        $("torchBtn").textContent = "FLASH: KHÔNG KHẢ DỤNG";
    }
});
$("zoomRange").addEventListener("input", async event => {
    if (!cameraTrack) return;
    try {
        await cameraTrack.applyConstraints({ advanced: [{ zoom: Number(event.target.value) }] });
    } catch (error) {
        console.warn("Camera zoom unavailable:", error);
        $("zoomRange").disabled = true;
        cameraStatus("Camera này không hỗ trợ điều chỉnh zoom.");
    }
});
$("copyResultBtn").addEventListener("click", () => copyText($("scanResultText").value));
$("clearHistoryBtn").addEventListener("click", () => {
    if (!confirm("Bạn có chắc muốn xóa toàn bộ lịch sử quét?")) return;
    localStorage.removeItem(SCAN_HISTORY_KEY);
    renderHistory();
});
document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopScannerCamera();
});
window.addEventListener("pagehide", stopScannerCamera);

renderHistory();

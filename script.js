// script.js

// Fungsi Pembulatan Kustom
function customRound(value) {
    if (isNaN(value) || value === null) {
        return value;
    }

    const intPart = Math.floor(value);
    const fracPart = value - intPart;

    if (fracPart < 0.5) {
        return Math.floor(value);
    } else if (fracPart > 0.5) {
        return Math.ceil(value);
    } else { // fracPart === 0.5
        if (intPart % 2 !== 0) { // Integer ganjil
            return Math.floor(value);
        } else { // Integer genap
            return Math.ceil(value);
        }
    }
}

// Fungsi untuk menampilkan pesan modal
function showModal(message) {
    const modal = document.getElementById('modal');
    const modalMessage = document.getElementById('modalMessage');
    modalMessage.textContent = message;
    modal.classList.remove('hidden');
}

// Fungsi untuk menyembunyikan pesan modal
function hideModal() {
    const modal = document.getElementById('modal');
    modal.classList.add('hidden');
}

document.getElementById('closeModal').addEventListener('click', hideModal);

// Fungsi utama untuk analisis dan pembuatan laporan
async function analyzeAndGenerateReport(file, sandiHeader, sandiTanggal, sandiWMO, sandiSuhu, sandiTekanan, sandiRH) {
    try {
        const text = await file.text();
        const lines = text.split('\n').filter(line => line.trim() !== '');

        // Abaikan header pertama
        const dataLines = lines.slice(1);

        if (dataLines.length === 0) {
            return {
                display: "Error: File CSV kosong atau tidak memiliki data yang valid.",
                copy: ""
            };
        }

        // Fungsi parse CSV sederhana
        const data = dataLines.map(line => {
            const values = line.split(',');
            return {
                timestamp: values[0] || null,
                temp_drybulb_c_tttttt: parseFloat(values[1]) || null,
                pressure_qff_mb_derived: parseFloat(values[2]) || null,
                relative_humidity_pc: parseFloat(values[3]) || null,
                rainfall_last_mm: parseFloat(values[4]) || null,
                wind_dir_deg_dd: parseFloat(values[5]) || null,
                wind_speed_ff: parseFloat(values[6]) || null,
            };
        });

        const numericData = data.filter(item => !isNaN(item.temp_drybulb_c_tttttt));

        if (numericData.length === 0) {
            return {
                display: "Error: Tidak ada data numerik yang valid ditemukan.",
                copy: ""
            };
        }

        // Perhitungan Statistik
        const temps = numericData.map(d => d.temp_drybulb_c_tttttt).filter(v => v !== null);
        const pressures = numericData.map(d => d.pressure_qff_mb_derived).filter(v => v !== null);
        const rhs = numericData.map(d => d.relative_humidity_pc).filter(v => v !== null);
        const windSpeeds = numericData.map(d => d.wind_speed_ff).filter(v => v !== null);
        const windDirs = numericData.map(d => d.wind_dir_deg_dd).filter(v => v !== null);

        const maxTempRaw = temps.length > 0 ? Math.max(...temps) : null;
        const minTempRaw = temps.length > 0 ? Math.min(...temps) : null;
        const maxPressureRaw = pressures.length > 0 ? Math.max(...pressures) : null;
        const minPressureRaw = pressures.length > 0 ? Math.min(...pressures) : null;
        const maxRHRaw = rhs.length > 0 ? Math.max(...rhs) : null;
        const minRHRaw = rhs.length > 0 ? Math.min(...rhs) : null;

        // Perhitungan Curah Hujan
        const rainfalls = numericData.map(d => d.rainfall_last_mm).filter(v => v !== null && v !== 8888);
        const rainfallRows1To3 = rainfalls.slice(0, 3).reduce((sum, val) => sum + val, 0);
        const totalRainfallAll = rainfalls.reduce((sum, val) => sum + val, 0);
        let totalRainfallRaw = totalRainfallAll - rainfallRows1To3;
        totalRainfallRaw = Math.max(0, totalRainfallRaw); // Pastikan tidak negatif

        const has8888 = data.some(d => d.rainfall_last_mm === 8888);
        let totalRainfallWxrev;
        let totalRainfallDisplay;

        if (has8888 && totalRainfallRaw === 0) {
            totalRainfallWxrev = 9999;
            totalRainfallDisplay = "8888 (TTU)";
        } else {
            totalRainfallWxrev = customRound(totalRainfallRaw * 10);
            totalRainfallDisplay = totalRainfallRaw.toFixed(2);
        }

        // Analisis Angin
        const categorizeWind = (direction) => {
            if (isNaN(direction)) return 'Unknown';
            if (direction === 0) return '0=Calm';
            if (direction >= 25 && direction <= 65) return '1=25-65';
            if (direction >= 70 && direction <= 110) return '2=70-110';
            if (direction >= 115 && direction <= 155) return '3=115-155';
            if (direction >= 160 && direction <= 200) return '4=160-200';
            if (direction >= 205 && direction <= 245) return '5=205-245';
            if (direction >= 250 && direction <= 295) return '6=250-295';
            if (direction >= 295 && direction <= 335) return '7=295-335';
            if (direction >= 340 || direction <= 20) return '8=340-20';
            return 'Unknown';
        };

        const windCategories = windDirs.map(categorizeWind).filter(cat => cat !== 'Unknown');
        const totalValidWindDataPoints = windCategories.length;
        let windCode = "00000";
        let windDisplaySummary = "N/A";
        const highestWindSpeed = windSpeeds.length > 0 ? customRound(Math.max(...windSpeeds)) : 0;

        if (totalValidWindDataPoints > 0) {
            const counts = {};
            windCategories.forEach(cat => counts[cat] = (counts[cat] || 0) + 1);
            const sortedCounts = Object.entries(counts).sort(([, a], [, b]) => b - a);

            const topWind1 = sortedCounts[0];
            const topWind2 = sortedCounts.length > 1 ? sortedCounts[1] : null;

            if (topWind1 && topWind2 && topWind1[1] === topWind2[1]) {
                const percentage1 = (topWind1[1] / totalValidWindDataPoints) * 100;
                const percentage2 = (topWind2[1] / totalValidWindDataPoints) * 100;
                const roundedPercentage1 = customRound(percentage1);
                const roundedPercentage2 = customRound(percentage2);

                const code1 = topWind1[0].split('=')[0];
                const code2 = topWind2[0].split('=')[0];

                const speed1 = parseInt(code1) === 0 ? 0 : highestWindSpeed;
                const speed2 = parseInt(code2) === 0 ? 0 : highestWindSpeed;

                const codeStr1 = `${String(roundedPercentage1).padStart(2, '0')}${code1}${String(speed1).padStart(2, '0')}`;
                const codeStr2 = `${String(roundedPercentage2).padStart(2, '0')}${code2}${String(speed2).padStart(2, '0')}`;
                
                windCode = `${codeStr1} ${codeStr2}`;
                windDisplaySummary = `Kategori Angin Terbanyak Pertama: ${topWind1[0]} (${(percentage1).toFixed(2)}%)\nKategori Angin Terbanyak Kedua: ${topWind2[0]} (${(percentage2).toFixed(2)}%)`;

            } else if (topWind1 && topWind1[0] === '0=Calm' && topWind2) {
                const percentageCalm = (topWind1[1] / totalValidWindDataPoints) * 100;
                const percentageSecond = (topWind2[1] / totalValidWindDataPoints) * 100;
                const roundedPercentageCalm = customRound(percentageCalm);
                const roundedPercentageSecond = customRound(percentageSecond);

                const calmCode = topWind1[0].split('=')[0];
                const secondCode = topWind2[0].split('=')[0];
                
                const secondWindData = data.filter(d => categorizeWind(d.wind_dir_deg_dd) === topWind2[0]);
                const highestSpeedSecondMost = secondWindData.length > 0 ? customRound(Math.max(...secondWindData.map(d => d.wind_speed_ff).filter(v => v !== null))) : 0;
                
                const calmWindCode = `${String(roundedPercentageCalm).padStart(2, '0')}${calmCode}00`;
                const secondWindCode = `${String(roundedPercentageSecond).padStart(2, '0')}${secondCode}${String(highestSpeedSecondMost).padStart(2, '0')}`;

                windCode = `${calmWindCode} ${secondWindCode}`;
                windDisplaySummary = `Kategori Angin Terbanyak Pertama: ${topWind1[0]} (${(percentageCalm).toFixed(2)}%)\nKategori Angin Terbanyak Kedua: ${topWind2[0]} (${(percentageSecond).toFixed(2)}%)`;

            } else if (topWind1) {
                const percentage = (topWind1[1] / totalValidWindDataPoints) * 100;
                const roundedPercentage = customRound(percentage);
                const code = topWind1[0].split('=')[0];
                windCode = `${String(roundedPercentage).padStart(2, '0')}${code}${String(highestWindSpeed).padStart(2, '0')}`;
                windDisplaySummary = `Kategori Angin Terbanyak: ${topWind1[0]} (${(percentage).toFixed(2)}%)`;
            }
        }

        // Ekstraksi Tanggal
        const firstTimestamp = numericData[0].timestamp;
        const dataDate = new Date(firstTimestamp);
        const nextDayDate = new Date(dataDate);
        nextDayDate.setDate(dataDate.getDate() + 1);

        // Format untuk Laporan WXREV
        const roundedMaxTemp = customRound(maxTempRaw);
        const roundedMinTemp = customRound(minTempRaw);
        const roundedMaxPressure = customRound(maxPressureRaw);
        const roundedMinPressure = customRound(minPressureRaw);
        const roundedMaxRH = customRound(maxRHRaw);
        const roundedMinRH = customRound(minRHRaw);

        const headerDateCode = String(nextDayDate.getDate()).padStart(2, '0') + "0000";
        const line1_wxrev = `MMID67 ${sandiHeader.toUpperCase()} ${headerDateCode}`;

        const monthCode = String(dataDate.getMonth() + 1).padStart(2, '0');
        const dateInWxrev = String(dataDate.getDate()).padStart(2, '0');
        const line2_wxrev = `WXREV ${monthCode}${dateInWxrev}${sandiTanggal}`;
        
        const pressureMaxFormatted = String(roundedMaxPressure).slice(-2);
        const pressureMinFormatted = String(roundedMinPressure).slice(-2);
        const rainfallFormatted = `0${String(totalRainfallWxrev).padStart(4, '0')}`;
        
        const line3_wxrev = `${sandiWMO.toUpperCase()} ${sandiSuhu}${String(roundedMaxTemp).padStart(2, '0')}${String(roundedMinTemp).padStart(2, '0')} ${sandiTekanan}${pressureMaxFormatted}${pressureMinFormatted} ${sandiRH}${String(roundedMaxRH).padStart(2, '0')}${String(roundedMinRH).padStart(2, '0')} ${rainfallFormatted} ${windCode}=`;

        // Ringkasan untuk Display
        const analysisSummary = `--- Ringkasan Hasil Analisis Data ---
Tanggal Data pada File: ${dataDate.getFullYear()}-${String(dataDate.getMonth() + 1).padStart(2, '0')}-${String(dataDate.getDate()).padStart(2, '0')}
Suhu Maksimum: ${maxTempRaw.toFixed(2)}°C (Dibulatkan: ${roundedMaxTemp}°C)
Suhu Minimum: ${minTempRaw.toFixed(2)}°C (Dibulatkan: ${roundedMinTemp}°C)
Tekanan Maksimum: ${maxPressureRaw.toFixed(2)} Mb (Dibulatkan: ${roundedMaxPressure} Mb)
Tekanan Minimum: ${minPressureRaw.toFixed(2)} Mb (Dibulatkan: ${roundedMinPressure} Mb)
RH Maksimum: ${maxRHRaw.toFixed(2)}% (Dibulatkan: ${roundedMaxRH}%)
RH Minimum: ${minRHRaw.toFixed(2)}% (Dibulatkan: ${roundedMinRH}%)
Total Curah Hujan (baris Z): ${totalRainfallDisplay} mm (Untuk WXREV: ${rainfallFormatted})
${windDisplaySummary}
Kecepatan Angin Tertinggi Keseluruhan: ${highestWindSpeed} Knot
--- LAPORAN WXREV LENGKAP ---
${line1_wxrev}
${line2_wxrev}
${line3_wxrev}
`;

        const wxrevReportForCopy = `${line1_wxrev}\n${line2_wxrev}\n${line3_wxrev}`;

        return {
            display: analysisSummary,
            copy: wxrevReportForCopy
        };

    } catch (error) {
        console.error("Error processing file:", error);
        return {
            display: `Error: Terjadi kesalahan saat memproses file. Pastikan format file CSV sudah benar. Detail: ${error.message}`,
            copy: ""
        };
    }
}

// Event Listeners
document.getElementById('processButton').addEventListener('click', async () => {
    const fileInput = document.getElementById('csvFile');
    const sandiHeader = document.getElementById('sandiHeader').value;
    const sandiTanggal = document.getElementById('sandiTanggal').value;
    const sandiWMO = document.getElementById('sandiWMO').value;
    const sandiSuhu = document.getElementById('sandiSuhu').value;
    const sandiTekanan = document.getElementById('sandiTekanan').value;
    const sandiRH = document.getElementById('sandiRH').value;
    const reportDisplay = document.getElementById('reportDisplay');
    const resultSection = document.getElementById('resultSection');

    if (!fileInput.files[0] || !sandiHeader || !sandiTanggal || !sandiWMO || !sandiSuhu || !sandiTekanan || !sandiRH) {
        showModal("Semua kolom input harus diisi dan file CSV harus dipilih!");
        return;
    }

    const file = fileInput.files[0];
    const { display, copy } = await analyzeAndGenerateReport(file, sandiHeader, sandiTanggal, sandiWMO, sandiSuhu, sandiTekanan, sandiRH);
    
    reportDisplay.textContent = display;
    window.wxrevReportToCopy = copy; // Simpan di global scope untuk tombol copy
    
    resultSection.style.display = 'block';
});

document.getElementById('copyButton').addEventListener('click', () => {
    const reportToCopy = window.wxrevReportToCopy;
    if (reportToCopy) {
        navigator.clipboard.writeText(reportToCopy).then(() => {
            showModal("Laporan WXREV berhasil disalin ke clipboard!");
        }).catch(err => {
            showModal("Gagal menyalin laporan. Silakan salin manual.");
            console.error("Gagal menyalin ke clipboard:", err);
        });
    } else {
        showModal("Tidak ada laporan yang dapat disalin.");
    }
});

import React, { useState, useEffect } from 'react';
import { Loader2, Layers, RefreshCw, AlertCircle, Download, X, CheckCircle, Copy } from 'lucide-react';

const fontStyles = `
  /* @import DIHAPUS DARI SINI AGAR TIDAK ERROR DI STACKBLITZ */
  
  .font-arabic { 
    font-family: 'Noto Naskh Arabic', serif; 
    line-height: 2.2; 
    letter-spacing: normal !important; 
    word-spacing: normal !important;
  }
  
  .font-latin { font-family: 'Inter', sans-serif; }
  
  .glass-card {
    background-color: rgba(255, 255, 255, 0.92);
    box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.05);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.8);
  }
  
  .hide-scroll::-webkit-scrollbar { display: none; }
  .hide-scroll { -ms-overflow-style: none; scrollbar-width: none; }
`;

export default function App() {
  const [inputWord, setInputWord] = useState('');
  const [linguisticData, setLinguisticData] = useState(null);
  const [generatedBg, setGeneratedBg] = useState(null);
  const [loadingStep, setLoadingStep] = useState(''); 
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [copySuccess, setCopySuccess] = useState(false);

  useEffect(() => {
    // 1. Suntik Font dengan cara aman (Mengatasi Error Import)
    const fontLink = document.createElement('link');
    fontLink.href = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Noto+Naskh+Arabic:wght@400;500;700&display=swap";
    fontLink.rel = "stylesheet";
    document.head.appendChild(fontLink);

    // 2. Suntik html2canvas
    const script = document.createElement('script');
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
    script.async = true;
    document.body.appendChild(script);

    return () => { 
      if (document.head.contains(fontLink)) document.head.removeChild(fontLink);
      if (document.body.contains(script)) document.body.removeChild(script); 
    };
  }, []);

  const delay = (ms) => new Promise(res => setTimeout(res, ms));

  // --- 1. FETCH TEXT DATA ---
  const fetchLinguisticData = async (word) => {
    const apiKey = "AIzaSyBo4TU8jnevQpmVEUFB6t8gsdmTJRQ6zJE"; // MASUKKAN API KEY ANDA DI SINI
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;

    const systemPrompt = `Anda adalah VISUAL GENERATION ENGINE + ARABIC MORPHOLOGY ENGINE.
TUGAS: Analisis input kata Arab dan kembalikan JSON.
ATURAN WAJIB (ZERO DEVIATION):
1. HARAKAT: Semua huruf Arab WAJIB berharakat lengkap.
2. HAMZAH WASHAL (ٱ): WAJIB untuk mashdar khumasi/sudasi dan amr tsulatsi.
3. TASHRIF: Wajib 7 form berurutan (Madhi, Mudhari', Mashdar, Isim Fa'il, Isim Maf'ul, Amr, Nahi).
4. CONTOH KALIMAT: 1 kalimat Arab berharakat untuk setiap form. Kata utama dibungkus tag <u>...</u>. Terjemahan juga dibungkus <u>...</u>.
5. PENULISAN: "Jenis" WAJIB sangat ringkas maksimal 2 kata (contoh: "Fi'il Madhi").`;

    const payload = {
      contents: [{ parts: [{ text: `Analisis kata ini: ${word}` }] }],
      systemInstruction: { parts: [{ text: systemPrompt }] },
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            word: { type: "STRING" }, meaning: { type: "STRING" },
            jadzr: { type: "STRING" }, type: { type: "STRING" },
            wazan: { type: "STRING" }, bina: { type: "STRING" }, lazim_mutaaddi: { type: "STRING" },
            mufrad_jamak: { type: "STRING" },
            murodif: { type: "ARRAY", items: { type: "STRING" } }, mudhad: { type: "ARRAY", items: { type: "STRING" } },
            ringkasan: { type: "STRING" },
            tashrif: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  slot: { type: "STRING" }, label_ar: { type: "STRING" }, label_id: { type: "STRING" },
                  arabic: { type: "STRING" }, latin: { type: "STRING" }, meaning: { type: "STRING" },
                  sentence_ar: { type: "STRING" }, sentence_id: { type: "STRING" }
                }
              }
            }
          }
        }
      }
    };

    let retries = 3;
    while (retries > 0) {
      try {
        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        if (!res.ok) throw new Error(`HTTP Error: ${res.status}`);
        const jsonResponse = await res.json();
        const textData = jsonResponse.candidates?.[0]?.content?.parts?.[0]?.text;
        if (textData) {
          const parsed = JSON.parse(textData);
          if (!parsed.tashrif || parsed.tashrif.length < 6) throw new Error("Format tashrif tidak lengkap.");
          return parsed;
        }
        throw new Error('Respons kosong');
      } catch (err) {
        retries--;
        if (retries === 0) throw err;
        await delay(2000);
      }
    }
  };

  // --- 2. FETCH BACKGROUND IMAGE ---
  const fetchGeneratedBackground = async () => {
    const apiKey = ""; // MASUKKAN API KEY ANDA DI SINI JUGA
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent?key=${apiKey}`;

    const imagePrompt = `A vertical 9:16 clean background for an Islamic educational infographic poster about Arabic language. 
Style: Beautiful layered paper cutouts, Ultra 3D depth, soft smooth aesthetic. 
Color palette: Warm sand background, soft cream, and subtle elegant teal green accents. 
Visuals: Subtle 3D abstract geometric shapes and paper waves concentrated ONLY at the top edge. The bottom portion MUST be completely plain and empty with no ornaments. NO TEXT. 8K resolution.`;

    const payload = {
      contents: [{ parts: [{ text: imagePrompt }] }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"] }
    };

    try {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const jsonResponse = await res.json();
      const inlineData = jsonResponse.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData;
      if (inlineData) return `data:${inlineData.mimeType};base64,${inlineData.data}`;
      return null;
    } catch (err) {
      console.error("Image generation failed:", err);
      return null; 
    }
  };

  const handleGenerate = async () => {
    if (!inputWord.trim()) { setError('Masukkan kata Arab.'); return; }
    setError(''); setLinguisticData(null); setGeneratedBg(null); setPreviewImage(null); setCopySuccess(false);

    try {
      setLoadingStep('text');
      const data = await fetchLinguisticData(inputWord);
      setLinguisticData(data);

      setLoadingStep('image');
      const bgUrl = await fetchGeneratedBackground();
      setGeneratedBg(bgUrl);
      
      setLoadingStep('');
    } catch (err) {
      setError(`Gagal: ${err.message}`);
      setLoadingStep('');
    }
  };

  // --- 3. ROBUST JPEG EXPORT ---
  const handleRenderImage = () => {
    if (!window.html2canvas) { 
      setError("Sistem generator belum siap. Tunggu sebentar."); 
      return; 
    }
    
    setDownloading(true);
    setError('');
    
    const element = document.getElementById('hybrid-infographic');
    
    window.html2canvas(element, { 
      scale: 2, 
      backgroundColor: generatedBg ? null : "#F4F1EA", 
      useCORS: true,
      logging: false
    }).then(canvas => {
      try {
        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        setPreviewImage(imgData);
        
        const link = document.createElement('a');
        link.href = imgData;
        link.download = `Tashrif_${linguisticData?.word || 'Istilahi'}.jpg`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } catch (err) {
        setError("Gagal memproses gambar.");
      }
      setDownloading(false);
    }).catch(err => {
      setError("Gagal merender gambar: " + err.message);
      setDownloading(false);
    });
  };

  const copyToClipboard = async () => {
    if (!previewImage) return;
    try {
      const response = await fetch(previewImage);
      const blob = await response.blob();
      await navigator.clipboard.write([
        new window.ClipboardItem({
          [blob.type]: blob
        })
      ]);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 3000);
    } catch (err) {
      alert("Browser Anda tidak mendukung fitur Salin Gambar langsung. Silakan Tekan & Tahan gambarnya.");
    }
  };

  const safeHTML = (text, isArabic = false) => {
    if (!text) return { __html: '-' };
    const replaced = text.replace(/<u>/g, isArabic ? '<u class="decoration-amber-500 decoration-2 underline-offset-4">' : '<u class="decoration-teal-600 underline-offset-2">');
    return { __html: replaced };
  };

  return (
    <div className="min-h-screen bg-gray-100 text-gray-800 font-latin flex flex-col md:flex-row p-4 md:p-6 gap-6 relative">
      <style dangerouslySetInnerHTML={{__html: fontStyles}} />

      {/* MODAL HASIL GAMBAR */}
      {previewImage && (
        <div className="fixed inset-0 z-[9999] bg-black/95 flex flex-col items-center justify-center p-4">
          
          <div className="w-full max-w-[450px] bg-teal-900 text-white p-4 rounded-xl mb-4 shadow-lg border border-teal-700 text-center">
            <h3 className="font-bold text-lg flex items-center justify-center gap-2 mb-1">
              <CheckCircle className="w-5 h-5 text-emerald-400" /> Render Sukses!
            </h3>
            <p className="text-amber-200 text-sm font-medium">
              Tekan & Tahan gambar di bawah, lalu pilih <b>"Simpan Gambar"</b>.
            </p>
          </div>
          
          <div className="w-full max-w-[450px] relative max-h-[60vh] overflow-y-auto hide-scroll rounded-xl shadow-2xl bg-white border-2 border-white/20">
             <img 
               src={previewImage} 
               alt="Infographic Result" 
               className="w-full h-auto block select-auto" 
               style={{ 
                 pointerEvents: 'auto', 
                 WebkitTouchCallout: 'default', 
                 touchAction: 'auto' 
               }} 
             />
          </div>

          <div className="w-full max-w-[450px] flex gap-3 mt-4">
            <button 
              onClick={copyToClipboard}
              className={`flex-1 flex justify-center items-center gap-2 px-4 py-3.5 rounded-xl font-bold transition-colors ${copySuccess ? 'bg-emerald-500 text-white' : 'bg-white hover:bg-gray-100 text-teal-900'}`}
            >
              {copySuccess ? <CheckCircle className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
              {copySuccess ? 'Tersalin!' : 'Salin (Copy)'}
            </button>
            <button 
              onClick={() => setPreviewImage(null)} 
              className="flex justify-center items-center gap-2 bg-gray-700 hover:bg-gray-600 text-white px-6 py-3.5 rounded-xl font-bold transition-colors"
            >
              <X className="w-5 h-5" /> Tutup
            </button>
          </div>
        </div>
      )}

      {/* PANEL KIRI: KONTROL */}
      <div className="w-full md:w-1/3 flex flex-col gap-5 bg-white p-6 rounded-3xl shadow-sm border border-gray-100 h-fit">
        <div>
          <h1 className="text-2xl font-bold text-teal-900 flex items-center gap-2 mb-2">
            <Layers className="text-amber-500 w-6 h-6" /> MorphoGen AI
          </h1>
          <p className="text-sm text-gray-500 font-medium">Hybrid Engine • Font Fix Applied</p>
        </div>

        <div className="flex flex-col gap-3">
          <input 
            type="text" 
            value={inputWord}
            onChange={(e) => setInputWord(e.target.value)}
            placeholder="Ketik Kosakata: ٱسْتَغْفَرَ" 
            className="font-arabic text-2xl px-4 py-3.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 text-right shadow-inner bg-gray-50 transition-all"
            dir="rtl"
            disabled={loadingStep !== ''}
            onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
          />
          <button 
            onClick={handleGenerate}
            disabled={loadingStep !== ''}
            className="w-full bg-teal-700 hover:bg-teal-800 text-white font-medium py-3.5 rounded-xl flex items-center justify-center gap-2 transition-all disabled:opacity-70 mt-1 shadow-md"
          >
            {loadingStep !== '' ? <Loader2 className="animate-spin w-5 h-5" /> : <RefreshCw className="w-5 h-5" />}
            {loadingStep === 'text' ? 'Menganalisis Morfologi...' : loadingStep === 'image' ? 'Melukis Latar AI...' : 'Generate Infografis'}
          </button>
        </div>

        {error && (
          <div className="p-3.5 bg-amber-50 text-amber-800 text-sm rounded-xl border border-amber-200 flex gap-2 shadow-sm">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" /> <span>{error}</span>
          </div>
        )}

        <hr className="border-gray-100 my-1" />
        
        {linguisticData && (
           <button 
             onClick={handleRenderImage}
             disabled={downloading}
             className="w-full bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-bold py-4 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg ring-1 ring-white/20"
           >
             {downloading ? <Loader2 className="animate-spin w-5 h-5" /> : <Download className="w-5 h-5" />}
             {downloading ? 'Mengonversi ke JPEG...' : 'Render & Simpan'}
           </button>
        )}
      </div>

      {/* PANEL KANAN: DISPLAY CANVAS HYBRID */}
      <div className="w-full md:w-2/3 flex justify-center items-start bg-gray-200 rounded-[2rem] p-4 md:p-8 overflow-auto relative custom-scrollbar min-h-[850px] shadow-inner">
        
        {loadingStep !== '' && (
          <div className="absolute inset-0 bg-gray-200/60 backdrop-blur-md z-50 flex flex-col items-center justify-center rounded-[2rem]">
            <Loader2 className="w-12 h-12 animate-spin text-teal-600 mb-4" />
            <p className="text-teal-800 font-bold text-lg">{loadingStep === 'text' ? 'Menyusun Presisi Imla...' : 'Melukis Latar Belakang 3D...'}</p>
          </div>
        )}

        {!linguisticData && loadingStep === '' && !error && (
          <div className="m-auto text-gray-400 flex flex-col items-center gap-3">
            <Layers className="w-16 h-16 opacity-30" />
            <p className="font-medium text-lg text-gray-500">Kanvas Hybrid Siap</p>
          </div>
        )}

        {/* KANVAS UTAMA 450px */}
        {linguisticData && (
          <div 
            id="hybrid-infographic"
            className="relative flex flex-col overflow-hidden rounded-md"
            dir="rtl"
            style={{ 
              width: '450px', 
              minHeight: '800px', 
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)',
              backgroundColor: '#F4F1EA',
              backgroundImage: generatedBg ? `url(${generatedBg})` : 'none',
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat'
            }}
          >
            {generatedBg && <div className="absolute inset-0 bg-white/45 pointer-events-none"></div>}
            {!generatedBg && <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(#134E4A 1px, transparent 1px)', backgroundSize: '16px 16px' }}></div>}

            {/* HEADER */}
            <div className="bg-teal-900/95 backdrop-blur-sm text-white pt-7 pb-4 px-4 text-center shadow-lg z-10 rounded-b-[2rem] border-b border-teal-700/50" dir="ltr">
              <h2 className="font-arabic text-[32px] font-bold drop-shadow-md leading-none mb-2">اَلتَّصْرِيفُ ٱلِاصْطِلَاحِيُّ</h2>
              <p className="font-latin text-[10px] font-bold text-teal-200 uppercase tracking-widest">Tashrif Istilahi</p>
            </div>

            <div className="flex-1 flex flex-col px-5 py-5 gap-5 z-10" dir="ltr">
              
              {/* INFO CARD */}
              <div className="glass-card rounded-2xl p-4 flex flex-row gap-3 relative overflow-hidden items-center">
                 <div className="absolute top-0 right-0 w-2 h-full bg-gradient-to-b from-amber-300 to-amber-500"></div>
                 
                 <div className="w-[55%] flex flex-col justify-center items-center text-center border-r border-gray-200/80 pr-2 py-2">
                   <div className="font-arabic text-4xl text-teal-800 font-bold mb-1.5 drop-shadow-sm leading-tight">{linguisticData.word}</div>
                   <div className="font-latin text-[9px] text-gray-600 uppercase tracking-widest font-extrabold leading-snug">{linguisticData.meaning}</div>
                 </div>
                 
                 <div className="w-[45%] flex flex-col gap-2.5 justify-center pl-2 pr-1">
                   <div className="flex flex-col items-end">
                     <span className="font-bold text-gray-400 text-[8px] uppercase tracking-wider mb-0.5">Jadzr:</span>
                     <span className="font-arabic text-[14px] text-teal-800 font-bold leading-none">{linguisticData.jadzr}</span>
                   </div>
                   <div className="flex flex-col items-end">
                     <span className="font-bold text-gray-400 text-[8px] uppercase tracking-wider mb-0.5">Jenis:</span>
                     <span className="font-bold text-gray-700 text-[11px] text-right leading-tight">{linguisticData.type}</span>
                   </div>
                   <div className="flex flex-col items-end">
                     <span className="font-bold text-gray-400 text-[8px] uppercase tracking-wider mb-0.5">Wazan:</span>
                     <span className="font-arabic text-[14px] text-teal-800 font-bold leading-none">{linguisticData.wazan}</span>
                   </div>
                 </div>
              </div>

              {/* GRID TASHRIF */}
              <div className="grid grid-cols-2 gap-4 pb-2">
                 {linguisticData.tashrif.map((t, i) => {
                   const isNahi = i === linguisticData.tashrif.length - 1;
                   return (
                     <div key={i} className={`glass-card rounded-2xl p-3.5 flex flex-col gap-3 transition-transform ${isNahi ? 'col-span-2' : ''}`}>
                        
                        <div className="flex flex-col items-center justify-center border-b border-gray-200/60 pb-2.5 gap-1.5">
                           <span className="font-arabic text-[14px] text-teal-900 font-bold drop-shadow-sm leading-none">{t.label_ar}</span>
                           <div className="bg-teal-600/15 text-teal-800 text-[8px] font-extrabold uppercase px-2.5 py-0.5 rounded-md border border-teal-600/10 tracking-widest text-center font-latin">
                             {t.label_id}
                           </div>
                        </div>

                        <div className="text-center py-2 flex-1 flex flex-col justify-center">
                          <span className="font-arabic font-bold text-teal-950 text-[32px] block leading-tight drop-shadow-sm">{t.arabic}</span>
                          <span className="text-[11px] text-amber-600 font-bold italic mt-2 block tracking-wide font-latin">{t.latin}</span>
                        </div>

                        <div className="bg-white/70 rounded-xl p-3 mt-auto border border-white/50 shadow-inner">
                           <p className="font-arabic text-[13px] text-gray-900 text-right leading-loose mb-1.5 drop-shadow-sm" dangerouslySetInnerHTML={safeHTML(t.sentence_ar, true)} />
                           <p className="font-latin text-[9px] text-gray-600 text-right italic leading-snug font-medium" dangerouslySetInnerHTML={safeHTML(t.sentence_id, false)} />
                        </div>
                     </div>
                   );
                 })}
              </div>
            </div>

            {/* FOOTER */}
            <div className="text-center py-3 z-10" dir="ltr">
               <p className="font-latin text-[8px] font-bold text-gray-400 uppercase tracking-widest"></p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

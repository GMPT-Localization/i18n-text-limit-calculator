import { useState, useEffect, useMemo, useRef } from 'react';
import { Type, ArrowRight, Fullscreen, Maximize, Settings2, Loader2, Copy, Check } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import { TRANSLATION_PROMPT_TEMPLATE } from '../translationsPrompt';

const TYPOGRAPHY_ROLES = [
  { id: 'custom', name: 'Custom Settings', family: 'system-ui, sans-serif', weight: 400, size: 14, letterSpacing: 0 },
  { id: 'headline-lg', name: 'Headline(lg)', family: 'TikTok Sans Display', weight: 500, size: 32, letterSpacing: 0.00 },
  { id: 'headline-md', name: 'Headline(md)', family: 'TikTok Sans Display', weight: 500, size: 24, letterSpacing: 1.00 },
  { id: 'headline-sm', name: 'Headline(sm)', family: 'TikTok Sans Display', weight: 500, size: 20, letterSpacing: 1.50 },
  { id: 'headline-sm-text', name: 'Headline(sm) Text', family: 'TikTok Sans Text', weight: 500, size: 18, letterSpacing: -0.16 },
  { id: 'title-md', name: 'Title(md)', family: 'TikTok Sans Text', weight: 500, size: 16, letterSpacing: 0.19 },
  { id: 'title-sm', name: 'Title(sm)', family: 'TikTok Sans Text', weight: 500, size: 14, letterSpacing: 0.67 },
  { id: 'body-lg', name: 'Body(lg)', family: 'TikTok Sans Text', weight: 400, size: 18, letterSpacing: -0.16 },
  { id: 'body-md', name: 'Body(md)', family: 'TikTok Sans Text', weight: 400, size: 16, letterSpacing: 0.19 },
  { id: 'body-sm', name: 'Body(sm)', family: 'TikTok Sans Text', weight: 400, size: 14, letterSpacing: 0.67 },
  { id: 'label-lg', name: 'Label(lg)', family: 'TikTok Sans Text', weight: 500, size: 14, letterSpacing: 0.67 },
  { id: 'label-md', name: 'Label(md)', family: 'TikTok Sans Text', weight: 500, size: 12, letterSpacing: 1.34 },
  { id: 'label-sm', name: 'Label(sm)', family: 'TikTok Sans Text', weight: 400, size: 12, letterSpacing: 1.34 },
  { id: 'data-annotation-sm', name: 'Data Annotation (sm)', family: 'TikTok Sans Text', weight: 400, size: 12, letterSpacing: 1.34 },
  { id: 'headline-number-lg', name: 'Headline-Number (lg)', family: 'TikTok Sans Display', weight: 500, size: 32, letterSpacing: -1.00 },
  { id: 'headline-number-md', name: 'Headline-Number (md)', family: 'TikTok Sans Display', weight: 500, size: 24, letterSpacing: -1.00 },
  { id: 'body-number-lg', name: 'Body-Number (lg)', family: 'TikTok Sans Text', weight: 400, size: 18, letterSpacing: -1.00 },
  { id: 'body-number-md', name: 'Body-Number (md)', family: 'TikTok Sans Text', weight: 400, size: 16, letterSpacing: -1.50 },
  { id: 'body-number-sm', name: 'Body-Number (sm)', family: 'TikTok Sans Text', weight: 400, size: 14, letterSpacing: -1.50 },
  { id: 'label-number-sm', name: 'Label-Number (sm)', family: 'TikTok Sans Text', weight: 400, size: 12, letterSpacing: -1.50 },
];

const ALL_LANGUAGES = [
  'Arabic', 'Brazilian Portuguese', 'Chinese (Simplified)', 'Czech',
  'French', 'German', 'Hebrew', 'Indonesian', 'Italian',
  'Japanese', 'Korean', 'Malay', 'Polish', 'Russian', 'Spanish',
  'Swedish', 'Thai', 'Vietnamese'
];

export default function Calculator() {
  const [calcMode, setCalcMode] = useState<'find-max-chars' | 'find-min-size' | 'test-content'>('find-max-chars');
  const [targetChars, setTargetChars] = useState<number | ''>(0);
  const [selectedRole, setSelectedRole] = useState<string>('title-md');
  const [pixelWidth, setPixelWidth] = useState<number | ''>(200);
  const [pixelHeight, setPixelHeight] = useState<number | ''>('');
  const [fontSize, setFontSize] = useState<number | ''>(16);
  const [fontSizeUnit, setFontSizeUnit] = useState<'px' | 'pt'>('px');
  const [fontWeight, setFontWeight] = useState<number>(500);
  const [fontFamily, setFontFamily] = useState<string>('TikTok Sans Text');
  const [letterSpacing, setLetterSpacing] = useState<number | ''>(0.19);
  const [letterSpacingUnit, setLetterSpacingUnit] = useState<'%' | 'px'>('%');
  const [expansionRule, setExpansionRule] = useState<string>('w3c');
  const [sampleText, setSampleText] = useState<string>('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ');
  const [sourceTextInput, setSourceTextInput] = useState<string>('');

  const [targetLanguage, setTargetLanguage] = useState<string>('None');
  const [translatedText, setTranslatedText] = useState<string>('');
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [isCopied, setIsCopied] = useState<boolean>(false);

  const [bulkTranslationStatus, setBulkTranslationStatus] = useState<string>('idle');
  const [bulkResults, setBulkResults] = useState<{ lang: string, text: string, width: number, charLimitExceeded?: boolean, overflow: boolean }[]>([]);

  const [metrics, setMetrics] = useState<{
    avgCharWidth: number;
    maxCapacity: number;
    sourceCharsSafe: number;
    sourceCharsMax: number;
    actualFactorMin: number;
    actualFactorMax: number;
    recommendedWidthMin?: number;
    recommendedWidthSafe?: number;
    translatedWidth?: number;
    config: {
      pixelWidthMin: number;
      pixelWidthSafe: number;
      pixelHeight?: number;
      numLines: number;
      targetChars: number;
      calcMode: 'find-max-chars' | 'find-min-size';
      fontSize: number;
      fontSizeUnit: 'px' | 'pt';
      fontWeight: number;
      fontFamily: string;
      letterSpacing: number;
      letterSpacingUnit: '%' | 'px';
    };
  } | null>(null);

  const calculate = () => {
    if ((calcMode === 'find-max-chars' && !pixelWidth) || (calcMode === 'test-content' && !sourceTextInput && !pixelWidth) || (calcMode === 'find-min-size' && !targetChars) || !fontSize || !sampleText) {
      setMetrics(null);
      return;
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Convert to numbers safely since we ensured they are not falsy above
    const numFontSize = Number(fontSize);
    const numTargetChars = Number(targetChars);
    const numPixelWidth = Number(pixelWidth);
    const numLetterSpacing = Number(letterSpacing);
    
    const fontSizePx = fontSizeUnit === 'pt' ? numFontSize * (4 / 3) : numFontSize;
    const spacingPx = letterSpacingUnit === '%' ? fontSizePx * (numLetterSpacing / 100) : numLetterSpacing;
    const actualFontFamily = fontFamily.replace(/TikTok Sans (Text|Display)/gi, 'Inter');
    
    ctx.font = `${fontWeight} ${fontSizePx}px "${actualFontFamily}", system-ui, sans-serif`;
    
    const textMetrics = ctx.measureText(sampleText);
    const baseAvgCharWidth = sampleText.length > 0 ? textMetrics.width / sampleText.length : 0;
    const avgCharWidth = baseAvgCharWidth + spacingPx;

    if (avgCharWidth === 0) {
      setMetrics(null);
      return;
    }

    const getFactors = (chars: number): [number, number] => {
      if (expansionRule === 'double') return [2.0, 2.0];
      if (chars < 15) return [1.8, 3.0];
      if (chars <= 30) return [1.5, 1.8];
      if (chars <= 50) return [1.3, 1.6];
      return [1.3, 1.3];
    };

    let sourceCharsSafe = 0;
    let sourceCharsMax = 0;
    let actualFactorMin = 1;
    let actualFactorMax = 1;
    let maxCapacity = 0;
    let requiredWidthMin = 0;
    let requiredWidthSafe = 0;
    let numLines = 1;

    if (calcMode === 'find-max-chars' || calcMode === 'test-content') {
      const capacityPerLine = Math.floor(numPixelWidth / avgCharWidth);
      const lineHeightPx = Math.ceil(fontSizePx * 1.5);
      numLines = typeof pixelHeight === 'number' && pixelHeight > 0 
        ? Math.max(1, Math.floor(pixelHeight / lineHeightPx)) 
        : 1;
      
      maxCapacity = capacityPerLine * numLines;

      if (calcMode === 'test-content' && sourceTextInput.trim().length > 0) {
        const charLen = sourceTextInput.trim().length;
        const [ruleMinF, ruleMaxF] = getFactors(charLen);
        sourceCharsSafe = Math.floor(maxCapacity / ruleMaxF);
        sourceCharsMax = Math.floor(maxCapacity / ruleMinF);
        
        if (sourceCharsSafe === sourceCharsMax && ruleMinF !== ruleMaxF) {
          sourceCharsMax += 1;
        }
        
        actualFactorMin = ruleMinF;
        actualFactorMax = ruleMaxF;
      } else {
        let minFactorUsed = 1;
        let maxFactorUsed = 1;

        for (let i = 1; i <= maxCapacity; i++) {
          const [minF, maxF] = getFactors(i);
          if (i * maxF <= maxCapacity) {
            sourceCharsSafe = i;
            maxFactorUsed = maxF;
          }
          if (i * minF <= maxCapacity) {
            sourceCharsMax = i;
            minFactorUsed = minF;
          }
        }
        actualFactorMin = minFactorUsed;
        actualFactorMax = maxFactorUsed;
      }
      requiredWidthMin = numPixelWidth;
      requiredWidthSafe = numPixelWidth;
    } else {
      sourceCharsSafe = numTargetChars;
      sourceCharsMax = numTargetChars;
      const [minF, maxF] = getFactors(numTargetChars);
      actualFactorMin = minF;
      actualFactorMax = maxF;
      
      const maxCapMin = Math.ceil(numTargetChars * minF);
      const maxCapMax = Math.ceil(numTargetChars * maxF);
      
      requiredWidthMin = Math.ceil(maxCapMin * avgCharWidth);
      requiredWidthSafe = Math.ceil(maxCapMax * avgCharWidth);
      maxCapacity = maxCapMax;
    }

    let recommendedWidthMin: number | undefined;
    let recommendedWidthSafe: number | undefined;

    if (calcMode === 'test-content' && sourceTextInput.trim().length > 0) {
      const charLen = sourceTextInput.trim().length;
      const [minF, maxF] = getFactors(charLen);
      recommendedWidthMin = Math.ceil(Math.ceil(charLen * minF) * avgCharWidth);
      recommendedWidthSafe = Math.ceil(Math.ceil(charLen * maxF) * avgCharWidth);
      
      if (!pixelWidth) {
        requiredWidthMin = recommendedWidthMin;
        requiredWidthSafe = recommendedWidthSafe;
        maxCapacity = Math.ceil(charLen * maxF) * numLines;
        sourceCharsSafe = charLen;
        sourceCharsMax = charLen;
      }
    }

    setMetrics({
      avgCharWidth,
      maxCapacity,
      sourceCharsSafe,
      sourceCharsMax,
      actualFactorMin,
      actualFactorMax,
      recommendedWidthMin,
      recommendedWidthSafe,
      config: { pixelWidthMin: requiredWidthMin, pixelWidthSafe: requiredWidthSafe, pixelHeight: typeof pixelHeight === 'number' ? pixelHeight : undefined, numLines, targetChars: numTargetChars, calcMode, fontSize: numFontSize, fontSizeUnit, fontWeight, fontFamily, letterSpacing: numLetterSpacing, letterSpacingUnit }
    });
  };

  const handleCheckAllLanguages = async () => {
    if (!sourceTextInput.trim() || !metrics) return;
    setBulkTranslationStatus('translating');
    try {
      if (!process.env.GEMINI_API_KEY) {
        throw new Error("API key is not set. Please set the Gemini API Key in the settings.");
      }
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = `Translate the text "${sourceTextInput}" from English to the following languages: ${ALL_LANGUAGES.join(', ')}. Return ONLY a valid JSON object where keys are the language names and values are the translated strings. Do not use markdown blocks.\n\n${TRANSLATION_PROMPT_TEMPLATE}`;
      
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
            systemInstruction: TRANSLATION_PROMPT_TEMPLATE,
            responseMimeType: "application/json",
        }
      });
      
      let json: Record<string, string>;
      try {
        json = JSON.parse(response.text || "{}");
      } catch (e) {
        let text = response.text ? response.text.replace(/```json/g, '').replace(/```/g, '') : "{}";
        const firstBrace = text.indexOf('{');
        const lastBrace = text.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace !== -1) {
          text = text.substring(firstBrace, lastBrace + 1);
        }
        json = JSON.parse(text);
      }
      
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      
      const { fontSize, fontSizeUnit, fontWeight, fontFamily, letterSpacing, letterSpacingUnit } = metrics.config;
      const fontSizePx = fontSizeUnit === 'pt' ? fontSize * (4 / 3) : fontSize;
      const spacingPx = letterSpacingUnit === '%' ? fontSizePx * (letterSpacing / 100) : letterSpacing;
      const actualFontFamily = fontFamily.replace(/TikTok Sans (Text|Display)/gi, 'Inter');

      ctx.font = `${fontWeight} ${fontSizePx}px "${actualFontFamily}", system-ui, sans-serif`;
      
      const maxAllowedWidth = metrics.config.pixelWidthSafe * metrics.config.numLines;
      const charLimit = (metrics.config.calcMode === 'test-content' && sourceTextInput) ? Math.ceil(sourceTextInput.length * metrics.actualFactorMax) : metrics.maxCapacity;
      
      const results = ALL_LANGUAGES.map(lang => {
        const translated: string = json[lang] || '';
        const textMetrics = ctx.measureText(translated);
        const measuredWidth = textMetrics.width + (translated.length * spacingPx);
        return {
          lang,
          text: translated,
          width: measuredWidth,
          charLimitExceeded: translated ? translated.length > charLimit : false,
          overflow: translated ? (measuredWidth > maxAllowedWidth || translated.length > charLimit) : false
        };
      });
      
      setBulkResults(results);
      setBulkTranslationStatus('done');
    } catch (error) {
      console.error("Bulk Translation Error:", error);
      setBulkTranslationStatus(error instanceof Error ? `error: ${error.message}` : 'error');
    }
  };

  useEffect(() => {
    calculate();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setBulkTranslationStatus('idle');
    setBulkResults([]);
    if (calcMode !== 'test-content') {
      setIsTranslating(false);
    }
  }, [sourceTextInput, targetLanguage, calcMode, metrics]);

  const translationIdRef = useRef(0);

  const handleTranslationRequest = async () => {
    if (calcMode !== 'test-content' || targetLanguage === 'None' || !sourceTextInput.trim()) {
      return;
    }

    const currentId = Date.now();
    translationIdRef.current = currentId;

    setIsTranslating(true);
    setTranslatedText('');
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = `Translate the following text from US English to ${targetLanguage}. Return ONLY the translated text without any explanation, markdown, or quotes.\n\nText to translate: ${sourceTextInput}\n\n${TRANSLATION_PROMPT_TEMPLATE}`;
      const responseStream = await ai.models.generateContentStream({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: TRANSLATION_PROMPT_TEMPLATE
        }
      });
      
      let fullText = '';
      for await (const chunk of responseStream) {
        if (translationIdRef.current !== currentId) break;
        fullText += chunk.text || '';
        setTranslatedText(fullText);
      }
    } catch (error) {
      if (translationIdRef.current === currentId) {
        console.error("Translation Error:", error);
        setTranslatedText("Translation Error");
      }
    } finally {
      if (translationIdRef.current === currentId) {
        setIsTranslating(false);
      }
    }
  };

  // Clear translation if not active mode or disabled
  useEffect(() => {
    if (calcMode !== 'test-content' || targetLanguage === 'None' || !sourceTextInput.trim()) {
      setTranslatedText('');
      setIsTranslating(false);
      translationIdRef.current = Date.now(); // Cancel any ongoing translation
    }
  }, [calcMode, targetLanguage, sourceTextInput]);

  useEffect(() => {
    if (!metrics || !translatedText) return;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { fontSize, fontSizeUnit, fontWeight, fontFamily, letterSpacing, letterSpacingUnit } = metrics.config;
    const fontSizePx = fontSizeUnit === 'pt' ? fontSize * (4 / 3) : fontSize;
    const spacingPx = letterSpacingUnit === '%' ? fontSizePx * (letterSpacing / 100) : letterSpacing;
    const actualFontFamily = fontFamily.replace(/TikTok Sans (Text|Display)/gi, 'Inter');

    ctx.font = `${fontWeight} ${fontSizePx}px "${actualFontFamily}", system-ui, sans-serif`;
    const textMetrics = ctx.measureText(translatedText);
    const measuredWidth = textMetrics.width + (translatedText.length * spacingPx);

    setMetrics(prev => prev ? { ...prev, translatedWidth: measuredWidth } : null);
  }, [translatedText, metrics?.config]);

  const targetCharLimit = (metrics && calcMode === 'test-content' && sourceTextInput) 
    ? Math.ceil(sourceTextInput.length * metrics.actualFactorMax) 
    : (metrics?.maxCapacity ?? 0);

  return (
    <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm flex flex-col overflow-hidden h-fit">
      {/* Top Half: Main Result */}
      <div className="w-full bg-neutral-50/50 p-10 lg:p-14 border-b border-neutral-200 flex flex-col items-center justify-center relative">
        <h2 className="text-sm font-bold text-neutral-400 uppercase mb-8 tracking-wide text-center">
          {calcMode === 'find-max-chars' || calcMode === 'test-content' ? 'Source Character Limit' : 'Required Container Size'}
        </h2>
        
        {calcMode === 'find-max-chars' || calcMode === 'test-content' ? (
          <div className="flex-1 flex flex-col items-center justify-center relative z-10 my-4">
            <div className="relative flex flex-col items-center">
              <div className="absolute -inset-10 border border-neutral-200/60 rounded-full animate-pulse"></div>
                  {calcMode === 'test-content' && sourceTextInput ? (
                <>
                  <div className="flex items-baseline gap-2 z-10">
                    <span className={`text-[120px] lg:text-[160px] leading-none font-bold tracking-tighter whitespace-nowrap ${metrics && pixelWidth !== '' && sourceTextInput.length > metrics.sourceCharsMax ? 'text-red-500' : 'text-neutral-900'}`}>
                      {sourceTextInput.length}
                    </span>
                    <span className="text-4xl lg:text-5xl font-bold text-neutral-300">
                      / {metrics && pixelWidth !== '' ? metrics.sourceCharsMax : '--'}
                    </span>
                  </div>
                  {metrics && pixelWidth !== '' && sourceTextInput.length > metrics.sourceCharsMax && (
                    <div className="mt-6 text-red-600 bg-red-50/90 backdrop-blur-sm px-5 py-3 rounded-xl font-semibold text-sm text-center border border-red-200 shadow-sm z-20 max-w-sm">
                      Given your design limit, the max source limit is {metrics.sourceCharsMax}, please adjust the container or font size.
                    </div>
                  )}
                  {metrics && metrics.recommendedWidthMin && metrics.recommendedWidthSafe && (
                    <div className="mt-4 text-neutral-600 bg-white/90 backdrop-blur-sm px-5 py-3 rounded-xl font-semibold text-sm text-center shadow-sm z-20 max-w-sm">
                      Recommended width: {metrics.recommendedWidthMin === metrics.recommendedWidthSafe ? `${metrics.recommendedWidthSafe}px` : `${metrics.recommendedWidthMin}-${metrics.recommendedWidthSafe}px`}
                    </div>
                  )}
                </>
              ) : (
                <span className="text-[120px] lg:text-[160px] leading-none font-bold tracking-tighter text-neutral-900 whitespace-nowrap">
                  {metrics ? (metrics.sourceCharsSafe === metrics.sourceCharsMax ? metrics.sourceCharsMax : `${metrics.sourceCharsSafe}-${metrics.sourceCharsMax}`) : '--'}
                </span>
              )}
            </div>
            {!(calcMode === 'test-content' && sourceTextInput) && (
              <p className="mt-10 text-neutral-500 font-medium tracking-wide">Safe to Maximum Source Characters Allowed</p>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center relative z-10 my-4">
            <div className="flex items-end gap-6 relative">
              <div className="absolute -inset-10 border border-neutral-200/60 rounded-full animate-pulse"></div>
              <div className="flex flex-col items-center">
                <span className="text-[80px] lg:text-[100px] leading-none font-bold tracking-tighter text-neutral-900 whitespace-nowrap">
                  {metrics ? (metrics.config.pixelWidthMin === metrics.config.pixelWidthSafe ? metrics.config.pixelWidthSafe : `${metrics.config.pixelWidthMin}-${metrics.config.pixelWidthSafe}`) : '--'}
                </span>
                <span className="text-sm font-semibold text-neutral-500 uppercase tracking-widest mt-2 whitespace-nowrap">Width Range (px)</span>
              </div>
              <span className="text-[40px] lg:text-[60px] font-light text-neutral-300 mb-8 z-10">×</span>
              <div className="flex flex-col items-center">
                <span className="text-[80px] lg:text-[100px] leading-none font-bold tracking-tighter text-neutral-900">
                  {metrics ? Math.ceil((metrics.config.fontSizeUnit === 'pt' ? metrics.config.fontSize * (4 / 3) : metrics.config.fontSize) * 1.5) : '--'}
                </span>
                <span className="text-sm font-semibold text-neutral-500 uppercase tracking-widest mt-2 whitespace-nowrap">Height (px)</span>
              </div>
            </div>
            <p className="mt-12 text-neutral-500 font-medium tracking-wide">Minimal to Safe Pixel Width Required</p>
          </div>
        )}
      </div>

      {/* Bottom Half: Inputs & Details */}
      <div className="flex flex-col lg:flex-row w-full bg-white">
        {/* Inputs Column */}
        <div className="w-full lg:w-1/2 p-8 lg:p-10 border-b lg:border-b-0 lg:border-r border-neutral-200 flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-sm font-bold text-neutral-400 uppercase tracking-wide">
              Geometry & Constraints
            </h3>
          </div>
          
          <div className="flex bg-neutral-100 p-1 rounded-lg mb-6 w-full">
            <button
              onClick={() => { 
                setCalcMode('find-max-chars'); 
                setMetrics(null); 
                if (pixelWidth === '') setPixelWidth(200);
              }}
              className={`flex-1 py-2 px-4 rounded-md text-xs font-bold uppercase transition-colors ${calcMode === 'find-max-chars' ? 'bg-white shadow-sm text-blue-600' : 'text-neutral-500 hover:text-neutral-700'}`}
            >
              Find Limit
            </button>
            <button
              onClick={() => { setCalcMode('find-min-size'); setMetrics(null); }}
              className={`flex-1 py-2 px-4 rounded-md text-xs font-bold uppercase transition-colors ${calcMode === 'find-min-size' ? 'bg-white shadow-sm text-blue-600' : 'text-neutral-500 hover:text-neutral-700'}`}
            >
              Find Size
            </button>
            <button
              onClick={() => { 
                setCalcMode('test-content'); 
                setMetrics(null); 
                setPixelWidth('');
              }}
              className={`flex-1 py-2 px-4 rounded-md text-xs font-bold uppercase transition-colors ${calcMode === 'test-content' ? 'bg-white shadow-sm text-blue-600' : 'text-neutral-500 hover:text-neutral-700'}`}
            >
              Test my content
            </button>
          </div>

          <div className="space-y-6 flex-1">
            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-2 uppercase">
                Typography Role
              </label>
              <select
                value={selectedRole}
                onChange={(e) => {
                  const roleId = e.target.value;
                  setSelectedRole(roleId);
                  if (roleId !== 'custom') {
                    const role = TYPOGRAPHY_ROLES.find(r => r.id === roleId);
                    if (role) {
                      setFontSize(role.size);
                      setFontSizeUnit('px');
                      setFontWeight(role.weight);
                      setFontFamily(role.family);
                      setLetterSpacing(role.letterSpacing);
                      setLetterSpacingUnit('%');
                    }
                  } else {
                    setFontSize(0);
                    setLetterSpacing(0);
                    setLetterSpacingUnit('%');
                    setPixelWidth(0);
                    setPixelHeight('');
                    setTargetChars(0);
                    setSourceTextInput('');
                  }
                }}
                className="w-full bg-[#edf3fd] border border-blue-200 rounded-lg px-4 py-3 text-sm focus:ring-1 focus:ring-blue-500 outline-none appearance-none cursor-pointer transition-colors"
              >
                {TYPOGRAPHY_ROLES.map(role => (
                  <option key={role.id} value={role.id}>{role.name}</option>
                ))}
              </select>
            </div>

            {calcMode === 'find-max-chars' || calcMode === 'test-content' ? (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-2 uppercase">
                    Container Width (PX)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="10"
                      value={pixelWidth}
                      onChange={(e) => setPixelWidth(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full bg-[#edf3fd] border border-blue-200 rounded-lg px-4 py-3 font-mono text-neutral-900 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-2 uppercase whitespace-nowrap">
                    Container Height (PX) <span className="text-[10px] text-neutral-400 font-normal lowercase ml-1">(opt.)</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="10"
                      value={pixelHeight}
                      onChange={(e) => setPixelHeight(e.target.value ? Number(e.target.value) : '')}
                      placeholder="Auto (1 line)"
                      className="w-full bg-[#edf3fd] border border-blue-200 rounded-lg px-4 py-3 font-mono text-neutral-900 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-2 uppercase">
                    Source Character
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      value={targetChars}
                      onFocus={(e) => {
                        if (targetChars === 0) {
                          setTargetChars('');
                        }
                      }}
                      onBlur={(e) => {
                        if (targetChars === '') {
                          setTargetChars(0);
                        }
                      }}
                      onChange={(e) => setTargetChars(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full bg-[#edf3fd] border border-blue-200 rounded-lg px-4 py-3 font-mono text-neutral-900 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
                    />
                  </div>
                </div>
                <div>
                  <label className="flex justify-between text-xs font-semibold text-neutral-600 mb-2 uppercase">
                    <span>Source Input (Optional)</span>
                    {sourceTextInput.length > 0 && (
                      <span className="text-blue-600 font-mono tracking-normal">{sourceTextInput.length} chars</span>
                    )}
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={sourceTextInput}
                      onChange={(e) => {
                        setSourceTextInput(e.target.value);
                        if (e.target.value.length > 0) {
                          setTargetChars(e.target.value.length);
                        }
                      }}
                      placeholder="Paste text to auto-detect length"
                      className="w-full bg-[#edf3fd] border border-blue-200 rounded-lg px-4 py-3 font-mono text-neutral-900 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-2 uppercase">
                Font Family
              </label>
              <input
                type="text"
                value={fontFamily}
                onChange={(e) => { setFontFamily(e.target.value); setSelectedRole('custom'); }}
                className="w-full bg-[#edf3fd] border border-blue-200 rounded-lg px-4 py-3 text-sm text-neutral-900 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
                placeholder="e.g. system-ui, sans-serif"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-2 uppercase">
                  Font Size
                </label>
                <div className="flex border border-blue-200 text-neutral-900 focus-within:ring-1 focus-within:ring-blue-500 focus-within:border-blue-500 rounded-lg overflow-hidden transition-colors bg-[#edf3fd]">
                  <input
                    type="number"
                    min="8"
                    value={fontSize}
                    onChange={(e) => { setFontSize(e.target.value === '' ? '' : Number(e.target.value)); setSelectedRole('custom'); }}
                    className="w-full px-4 py-3 font-mono bg-transparent outline-none min-w-0"
                  />
                  <select
                    value={fontSizeUnit}
                    onChange={(e) => { setFontSizeUnit(e.target.value as 'px'|'pt'); setSelectedRole('custom'); }}
                    className="bg-blue-100/50 border-l border-blue-200 px-3 py-3 text-xs font-bold text-blue-900 outline-none appearance-none cursor-pointer"
                  >
                    <option value="px">PX</option>
                    <option value="pt">PT</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-2 uppercase">
                  Letter Spacing
                </label>
                <div className="flex border border-blue-200 text-neutral-900 focus-within:ring-1 focus-within:ring-blue-500 focus-within:border-blue-500 rounded-lg overflow-hidden transition-colors bg-[#edf3fd]">
                  <input
                    type="number"
                    step="0.01"
                    value={letterSpacing}
                    onChange={(e) => { setLetterSpacing(e.target.value === '' ? '' : Number(e.target.value)); setSelectedRole('custom'); }}
                    className="w-full px-4 py-3 font-mono bg-transparent outline-none min-w-0"
                  />
                  <select
                    value={letterSpacingUnit}
                    onChange={(e) => { setLetterSpacingUnit(e.target.value as '%' | 'px'); setSelectedRole('custom'); }}
                    className="bg-blue-100/50 border-l border-blue-200 px-3 py-3 text-xs font-bold text-blue-900 outline-none appearance-none cursor-pointer"
                  >
                    <option value="%">%</option>
                    <option value="px">PX</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-100">
              <label className="block text-xs font-semibold text-neutral-600 mb-2 uppercase">
                Expansion Guideline
              </label>
              <select
                value={expansionRule}
                onChange={(e) => setExpansionRule(e.target.value)}
                className="w-full bg-neutral-50 border border-neutral-200 rounded-lg px-4 py-3 text-sm focus:ring-1 focus:ring-neutral-400 outline-none appearance-none cursor-pointer"
              >
                <option value="w3c">Dynamic (Based on Guidelines)</option>
                <option value="double">Always 2x (Strict Double)</option>
              </select>
              <p className="text-[10px] uppercase font-bold tracking-widest text-neutral-400 mt-2">
                {expansionRule === 'w3c' 
                  ? (calcMode === 'find-min-size' 
                      ? "Dynamic: Rule applied based on source length" 
                      : "Dynamic: Rule applied based on container capacity")
                  : "Strict Double: 2.0x for all length"}
              </p>
            </div>

            <button 
              onClick={calculate}
              className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold tracking-tight hover:bg-blue-700 transition-colors mt-2 uppercase text-xs shadow-sm hover:shadow active:translate-y-px"
            >
              Calculate Recommendation
            </button>
          </div>
        </div>

        {/* Details Column */}
        <div className="w-full lg:w-1/2 p-8 lg:p-10 flex flex-col gap-6 bg-white">
          <div className="space-y-6">
            {calcMode === 'test-content' && (
              <>
                <div>
                  <label className="flex justify-between text-xs font-semibold text-neutral-600 mb-2 uppercase">
                    <span>Source Text</span>
                    <span className="text-blue-600 font-mono tracking-normal">{sourceTextInput.length} chars</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={sourceTextInput}
                      onChange={(e) => {
                        setSourceTextInput(e.target.value);
                      }}
                      placeholder="Type text to translate..."
                      className="w-full bg-[#edf3fd] border border-blue-200 rounded-lg px-4 py-3 font-mono text-neutral-900 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
                    />
                  </div>
                  {metrics && sourceTextInput.length > 0 && (
                    <div className="flex justify-between items-center mt-3 px-1">
                      <span className="text-[10px] font-bold text-neutral-500 uppercase flex items-center">
                        Target Char Limit
                        <div className="ml-2 group relative">
                          <div className="text-[9px] w-3 h-3 rounded-full border border-neutral-300 flex items-center justify-center text-neutral-400 cursor-help">?</div>
                          <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-1 w-48 p-2 bg-neutral-800 text-white text-xs rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all pointer-events-none z-50">
                            The W3C maximum expected char length for translation based on a {sourceTextInput.length}-char source text.
                          </div>
                        </div>
                      </span>
                      <span className="text-xs font-mono font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded shadow-sm border border-orange-100">
                        {Math.ceil(sourceTextInput.length * metrics.actualFactorMax)} chars
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-2 uppercase">
                    Target Language
                  </label>
                  <select
                    value={targetLanguage}
                    onChange={(e) => setTargetLanguage(e.target.value)}
                    className="w-full bg-[#edf3fd] border border-blue-200 rounded-lg px-4 py-3 text-sm focus:ring-1 focus:ring-blue-500 outline-none appearance-none cursor-pointer transition-colors"
                  >
                    <option value="None">None (Show bounds only)</option>
                    <option value="Arabic">🇸🇦 Arabic</option>
                    <option value="Brazilian Portuguese">🇧🇷 Brazilian Portuguese</option>
                    <option value="Chinese (Simplified)">🇨🇳 Chinese (Simplified)</option>
                    <option value="Czech">🇨🇿 Czech</option>
                    <option value="French">🇫🇷 French</option>
                    <option value="German">🇩🇪 German</option>
                    <option value="Hebrew">🇮🇱 Hebrew</option>
                    <option value="Indonesian">🇮🇩 Indonesian</option>
                    <option value="Italian">🇮🇹 Italian</option>
                    <option value="Japanese">🇯🇵 Japanese</option>
                    <option value="Korean">🇰🇷 Korean</option>
                    <option value="Malay">🇲🇾 Malay</option>
                    <option value="Polish">🇵🇱 Polish</option>
                    <option value="Russian">🇷🇺 Russian</option>
                    <option value="Spanish">🇪🇸 Spanish</option>
                    <option value="Swedish">🇸🇪 Swedish</option>
                    <option value="Thai">🇹🇭 Thai</option>
                    <option value="Vietnamese">🇻🇳 Vietnamese</option>
                  </select>
                  
                  {targetLanguage !== 'None' && sourceTextInput.trim() && (
                    <button
                      onClick={handleTranslationRequest}
                      disabled={isTranslating}
                      className="w-full mt-3 bg-neutral-800 text-white rounded-lg px-4 py-3 text-sm font-semibold hover:bg-neutral-900 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {isTranslating && <Loader2 className="w-4 h-4 animate-spin" />}
                      Translate Content
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Visualizer */}
          <div className="rounded-xl border border-neutral-200 p-6 flex flex-col bg-neutral-50 relative group">
            <div className="mb-4 min-h-[24px]">
              <h3 className="text-[10px] font-black text-neutral-400 uppercase tracking-widest">
                Container Preview
              </h3>
            </div>
            
            <div className="flex-1 bg-white border border-neutral-200 border-dashed rounded-lg p-4 flex flex-col items-center justify-center overflow-x-auto gap-4">
              {metrics ? (
                <>
                  <div className="flex flex-col items-center gap-2 w-full max-w-full shrink-0">
                    <span className="text-[10px] uppercase font-bold text-neutral-400">Source Constraint</span>
                    <div 
                      className="relative bg-white border border-neutral-300 shadow-sm overflow-hidden mx-auto transition-all duration-300"
                      style={{
                        width: `${metrics?.config.pixelWidthSafe ?? pixelWidth}px`,
                        maxWidth: '100%',
                        height: metrics?.config.pixelHeight ? `${metrics.config.pixelHeight}px` : `${Math.ceil(((metrics?.config.fontSizeUnit ?? fontSizeUnit) === 'pt' ? (metrics?.config.fontSize ?? fontSize) * (4 / 3) : (metrics?.config.fontSize ?? fontSize)) * 1.5)}px`,
                        fontFamily: `"${(metrics?.config.fontFamily ?? fontFamily).replace(/TikTok Sans (Text|Display)/gi, 'Inter')}", system-ui, sans-serif`,
                        fontSize: `${(metrics?.config.fontSizeUnit ?? fontSizeUnit) === 'pt' ? (metrics?.config.fontSize ?? fontSize) * (4 / 3) : (metrics?.config.fontSize ?? fontSize)}px`,
                        fontWeight: metrics?.config.fontWeight ?? fontWeight,
                        letterSpacing: (metrics?.config.letterSpacingUnit ?? letterSpacingUnit) === '%' ? `${((metrics?.config.fontSizeUnit ?? fontSizeUnit) === 'pt' ? (metrics?.config.fontSize ?? fontSize) * (4 / 3) : (metrics?.config.fontSize ?? fontSize)) * ((metrics?.config.letterSpacing ?? letterSpacing) / 100)}px` : `${metrics?.config.letterSpacing ?? letterSpacing}px`,
                        wordBreak: 'break-all',
                        lineHeight: 1.5,
                      }}
                    >
                      <div 
                        className="w-full h-full text-left"
                        dir="ltr"
                      >
                        <span className="bg-neutral-200 text-neutral-900" title="Source Text Space">
                          {(calcMode === 'test-content' || calcMode === 'find-min-size') && sourceTextInput ? (calcMode === 'test-content' ? sourceTextInput : sourceTextInput.slice(0, metrics.sourceCharsMax)) : sampleText.repeat(Math.ceil(metrics.sourceCharsMax / sampleText.length) || 1).slice(0, metrics.sourceCharsMax)}
                        </span>
                        <span className="bg-neutral-100 text-neutral-400" title="Reserved Expansion Space">
                          {"\u25A0".repeat(Math.max(0, metrics.maxCapacity - ((calcMode === 'test-content' || calcMode === 'find-min-size') && sourceTextInput ? (calcMode === 'test-content' ? sourceTextInput.length : Math.min(sourceTextInput.length, metrics.sourceCharsMax)) : metrics.sourceCharsMax)))}
                        </span>
                      </div>
                    </div>
                  </div>

                  {calcMode === 'test-content' && targetLanguage !== 'None' && (
                    <div className="flex flex-col items-center gap-2 w-full max-w-full shrink-0 mt-4 border-t border-neutral-100 pt-4">
                      <div className="flex justify-between items-center w-full min-h-[28px]">
                        <div className="w-[72px]"></div>
                        <span className="text-[10px] uppercase font-bold text-neutral-400 flex items-center justify-center">
                          Target Translation ({targetLanguage})
                          {translatedText && (
                            <span className={`ml-2 font-mono flex items-center px-1.5 py-0.5 rounded text-[9px] ${translatedText.length > targetCharLimit ? 'bg-orange-100 text-orange-700 border border-orange-200 shadow-sm font-bold' : 'bg-neutral-100 text-neutral-500 font-medium'} lowercase`}>
                              {translatedText.length > targetCharLimit ? `LIMIT (${translatedText.length}/${targetCharLimit})` : `${translatedText.length} chars`}
                            </span>
                          )}
                        </span>
                        <div className="w-[72px] flex justify-end">
                          {translatedText && (
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(translatedText);
                                setIsCopied(true);
                                setTimeout(() => setIsCopied(false), 2000);
                              }}
                              className="flex items-center gap-1.5 px-2 py-1 bg-white border border-neutral-200 rounded text-[10px] uppercase font-bold text-neutral-500 hover:text-neutral-700 hover:bg-neutral-50 transition-colors shadow-sm"
                              title="Copy localized text"
                            >
                              {isCopied ? <Check className="w-3 h-3 text-green-600" /> : <Copy className="w-3 h-3" />}
                              {isCopied ? 'Copied' : 'Copy'}
                            </button>
                          )}
                        </div>
                      </div>
                      <div 
                        className="relative bg-white border border-neutral-300 shadow-sm overflow-hidden mx-auto transition-all duration-300"
                        style={{
                          width: `${metrics?.config.pixelWidthSafe ?? pixelWidth}px`,
                          maxWidth: '100%',
                          height: metrics?.config.pixelHeight ? `${metrics.config.pixelHeight}px` : `${Math.ceil(((metrics?.config.fontSizeUnit ?? fontSizeUnit) === 'pt' ? (metrics?.config.fontSize ?? fontSize) * (4 / 3) : (metrics?.config.fontSize ?? fontSize)) * 1.5)}px`,
                          fontFamily: `"${(metrics?.config.fontFamily ?? fontFamily).replace(/TikTok Sans (Text|Display)/gi, 'Inter')}", system-ui, sans-serif`,
                          fontSize: `${(metrics?.config.fontSizeUnit ?? fontSizeUnit) === 'pt' ? (metrics?.config.fontSize ?? fontSize) * (4 / 3) : (metrics?.config.fontSize ?? fontSize)}px`,
                          fontWeight: metrics?.config.fontWeight ?? fontWeight,
                          letterSpacing: (metrics?.config.letterSpacingUnit ?? letterSpacingUnit) === '%' ? `${((metrics?.config.fontSizeUnit ?? fontSizeUnit) === 'pt' ? (metrics?.config.fontSize ?? fontSize) * (4 / 3) : (metrics?.config.fontSize ?? fontSize)) * ((metrics?.config.letterSpacing ?? letterSpacing) / 100)}px` : `${metrics?.config.letterSpacing ?? letterSpacing}px`,
                          wordBreak: 'break-all',
                          lineHeight: 1.5,
                        }}
                      >
                        {isTranslating && !translatedText ? (
                          <div className="w-full h-full bg-neutral-200 flex items-center justify-center text-neutral-500 overflow-hidden text-sm">
                            <Loader2 className="w-4 h-4 animate-spin mr-2" /> Translating...
                          </div>
                        ) : translatedText ? (
                          <div 
                            className="w-full h-full bg-blue-50 text-blue-900 border-blue-300 relative text-left"
                            dir="ltr"
                          >
                            {translatedText}
                            {isTranslating && <span className="inline-block w-1.5 h-4 ml-1 align-middle bg-blue-500 animate-pulse" />}
                            {(() => {
                              const isPhysicalOverflow = (metrics.translatedWidth ?? 0) > metrics.config.pixelWidthSafe * metrics.config.numLines;
                              if (isPhysicalOverflow) {
                                return (
                                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1 z-20">
                                    <div className="text-[10px] font-bold text-red-600 bg-white/90 px-1 rounded shadow-sm border border-red-200">
                                      WIDTH OVERFLOW
                                    </div>
                                  </div>
                                );
                              }
                              return null;
                            })()}
                          </div>
                        ) : (
                          <div className="w-full h-full bg-neutral-100/50 flex items-center justify-center text-neutral-400 overflow-hidden text-xs">
                            Awaiting text...
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-neutral-400 text-xs">Invalid</div>
              )}
            </div>
          </div>
          
          {/* Multi-Language Overflow Check */}
          {calcMode === 'test-content' && (
            <div className="rounded-xl p-6 border border-neutral-200 flex flex-col bg-neutral-50">
              <div className="flex justify-between items-center mb-4">
                 <h3 className="text-[10px] font-black text-neutral-400 uppercase tracking-widest">Global Overflow Risk</h3>
                 <button 
                   onClick={handleCheckAllLanguages}
                   disabled={bulkTranslationStatus === 'translating' || !sourceTextInput.trim()}
                   className="px-3 py-1.5 bg-white border border-neutral-200 shadow-sm rounded-md text-[10px] font-bold uppercase text-neutral-600 hover:bg-neutral-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                 >
                   {bulkTranslationStatus === 'translating' ? 'Checking...' : bulkTranslationStatus === 'done' ? 'Re-check' : 'Check All Languages'}
                 </button>
              </div>
              
              {bulkTranslationStatus === 'done' && (
                 <div className="space-y-3 mt-2">
                    {(() => {
                      const overflows = bulkResults.filter(r => r.overflow);
                      if (overflows.length === 0) {
                        return <div className="text-sm text-green-600 font-medium">✅ No overflow risk across {bulkResults.length} languages.</div>;
                      }
                      return (
                        <>
                          <div className="text-sm text-red-600 font-medium">
                            ⚠️ {overflows.length} out of {bulkResults.length} languages have overflow risk.
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {overflows.map(r => (
                              <div key={r.lang} className="px-2 py-1 bg-red-100 text-red-800 text-xs rounded border border-red-200 font-medium flex items-center gap-1.5" title={r.text}>
                                <span>{r.lang}</span>
                                {r.charLimitExceeded && (
                                  <span className="bg-red-200 text-[9px] px-1 rounded-sm uppercase font-bold tracking-wider">Char</span>
                                )}
                                {r.width > metrics.config.pixelWidthSafe * metrics.config.numLines && (
                                  <span className="bg-red-200 text-[9px] px-1 rounded-sm uppercase font-bold tracking-wider">Width</span>
                                )}
                              </div>
                            ))}
                          </div>
                        </>
                      );
                    })()}
                 </div>
              )}
              {bulkTranslationStatus.startsWith('error') && (
                <div className="text-sm text-red-600 mt-2 font-medium">{bulkTranslationStatus}</div>
              )}
              {!bulkTranslationStatus.startsWith('error') && bulkTranslationStatus !== 'done' && (
                <div className="text-xs text-neutral-500">
                  Translate into all {ALL_LANGUAGES.length} target languages to identify which ones might exceed the container bounds.
                </div>
              )}
            </div>
          )}

          {/* Calculation Logic */}
          <div className="rounded-xl p-6 border border-neutral-200 flex flex-col bg-neutral-50 flex-1">
            <h3 className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-4">Calculation Logic</h3>
            <div className="space-y-4 flex-1 flex flex-col justify-center">
              <div className="flex justify-between text-sm">
                <span className="text-neutral-500 truncate mr-2">Avg. Width (@{metrics?.config.fontSize ?? fontSize}{metrics?.config.fontSizeUnit ?? fontSizeUnit})</span>
                <span className="font-mono font-medium">≈ {metrics ? metrics.avgCharWidth.toFixed(1) : '--'}px</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-neutral-500 truncate mr-2">Max Capacity</span>
                <span className="font-mono font-medium text-neutral-900">{metrics ? metrics.maxCapacity : '--'}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-neutral-500 truncate mr-2">Estimated Lines</span>
                <span className="font-mono font-medium text-neutral-900">{metrics ? metrics.config.numLines : '--'}</span>
              </div>
              <div className="flex justify-between text-sm pt-3 border-t border-neutral-200">
                <span className="text-neutral-500 truncate mr-2">Expansion Factor</span>
                <span className="font-mono font-medium text-neutral-900">
                  {metrics ? 
                    (metrics.actualFactorMin === metrics.actualFactorMax 
                      ? `${metrics.config.calcMode === 'find-max-chars' || metrics.config.calcMode === 'test-content' ? '÷' : '×'} ${metrics.actualFactorMax.toFixed(1)}x` 
                      : `${metrics.config.calcMode === 'find-max-chars' || metrics.config.calcMode === 'test-content' ? '÷' : '×'} ${metrics.actualFactorMin.toFixed(1)}x - ${metrics.actualFactorMax.toFixed(1)}x`) 
                    : '--'}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold text-neutral-900 pt-1">
                <span className="truncate mr-2">
                  {metrics?.config.calcMode === 'find-max-chars' || metrics?.config.calcMode === 'test-content' ? 'Final Limit' : 'Min Width'}
                </span>
                <span className="font-mono bg-yellow-200 px-1">
                  {metrics ? 
                    (metrics.config.calcMode === 'find-max-chars' || metrics.config.calcMode === 'test-content'
                      ? (metrics.sourceCharsSafe === metrics.sourceCharsMax ? metrics.sourceCharsMax : `${metrics.sourceCharsSafe}-${metrics.sourceCharsMax}`) 
                      : (metrics.config.pixelWidthMin === metrics.config.pixelWidthSafe ? `${metrics.config.pixelWidthSafe}px` : `${metrics.config.pixelWidthMin}-${metrics.config.pixelWidthSafe}px`)) 
                    : '--'}
                </span>
              </div>
            </div>
          </div>
          
        </div>
      </div>
    </div>
  );
}

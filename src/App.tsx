/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { GoogleGenAI } from "@google/genai";
import { motion, AnimatePresence } from "motion/react";
import Markdown from 'react-markdown';
import { 
  Box, 
  Image as ImageIcon, 
  Layout, 
  Newspaper, 
  Share2, 
  Sparkles, 
  Loader2, 
  ArrowRight,
  Info,
  RefreshCw,
  Download
} from "lucide-react";

// Types
interface BrandAsset {
  id: string;
  type: 'billboard' | 'newspaper' | 'social';
  title: string;
  description: string;
  aspectRatio: "1:1" | "3:4" | "4:3" | "9:16" | "16:9";
  imageUrl?: string;
  loading: boolean;
  error?: string;
}

const INITIAL_ASSETS: BrandAsset[] = [
  {
    id: 'billboard',
    type: 'billboard',
    title: 'Outdoor Billboard',
    description: 'A high-impact 16:9 billboard in a modern urban setting.',
    aspectRatio: '16:9',
    loading: false
  },
  {
    id: 'newspaper',
    type: 'newspaper',
    title: 'Newspaper Ad',
    description: 'A classic full-page 3:4 advertisement in a premium broadsheet.',
    aspectRatio: '3:4',
    loading: false
  },
  {
    id: 'social',
    type: 'social',
    title: 'Social Media Post',
    description: 'A clean 1:1 square post for modern social platforms.',
    aspectRatio: '1:1',
    loading: false
  }
];

export default function App() {
  const [productInput, setProductInput] = useState('');
  const [detailedSpec, setDetailedSpec] = useState('');
  const [assets, setAssets] = useState<BrandAsset[]>(INITIAL_ASSETS);
  const [isGeneratingSpec, setIsGeneratingSpec] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

  const generateBrandAssets = async () => {
    if (!productInput.trim()) return;

    setError(null);
    setIsGeneratingSpec(true);
    setAssets(prev => prev.map(a => ({ ...a, loading: true, imageUrl: undefined, error: undefined })));

    try {
      // Step 1: Generate a detailed visual specification for the product to ensure consistency
      const specResponse = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Create a highly detailed visual specification for a product described as: "${productInput}". 
        
        Format the response as a structured list of bullet points using Markdown.
        Focus on:
        - **Materials & Textures**: (e.g., brushed aluminum, matte glass, organic linen)
        - **Colors & Finishes**: (e.g., midnight blue, satin finish, high-gloss)
        - **Design Features**: (e.g., distinctive logos, ergonomic curves, minimalist buttons)
        - **Lighting & Mood**: (e.g., soft studio lighting, high contrast, warm twilight)
        
        IMPORTANT: Do NOT include any people in the description. The product should be the sole focus.
        Keep it concise but vivid.`,
      });

      const spec = specResponse.text || productInput;
      setDetailedSpec(spec);
      setIsGeneratingSpec(false);

      // Step 2: Generate images for each medium in parallel
      const generationPromises = assets.map(async (asset) => {
        try {
          const prompt = `A professional commercial photograph of the following product: ${spec}. 
          The product is shown as a ${asset.type === 'billboard' ? 'massive billboard in a high-end city square at twilight' : 
          asset.type === 'newspaper' ? 'full-page advertisement in a high-quality newspaper laid on a wooden table' : 
          'clean, minimalist social media product shot with soft studio lighting'}.
          
          CRITICAL CONSTRAINTS:
          - NO PEOPLE in the image.
          - The product must be clearly visible and consistent with the specification.
          - High-end, commercial aesthetic.
          - No text on the product or in the background unless it's a simple logo.`;

          const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts: [{ text: prompt }] },
            config: {
              imageConfig: {
                aspectRatio: asset.aspectRatio,
              }
            }
          });

          let imageUrl = '';
          for (const part of response.candidates[0].content.parts) {
            if (part.inlineData) {
              imageUrl = `data:image/png;base64,${part.inlineData.data}`;
              break;
            }
          }

          if (!imageUrl) throw new Error("No image data returned");

          setAssets(prev => prev.map(a => a.id === asset.id ? { ...a, imageUrl, loading: false } : a));
        } catch (err) {
          console.error(`Error generating ${asset.type}:`, err);
          setAssets(prev => prev.map(a => a.id === asset.id ? { ...a, loading: false, error: 'Generation failed' } : a));
        }
      });

      await Promise.all(generationPromises);
    } catch (err) {
      console.error("Overall generation error:", err);
      setError("Failed to initialize brand generation. Please try again.");
      setIsGeneratingSpec(false);
      setAssets(prev => prev.map(a => ({ ...a, loading: false })));
    }
  };

  return (
    <div className="min-h-screen flex flex-col data-grid">
      {/* Header */}
      <header className="h-16 border-b border-gray-200 bg-white/50 backdrop-blur-sm flex items-center px-6 sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-brand-ink rounded-lg flex items-center justify-center text-white">
            <Sparkles size={18} />
          </div>
          <h1 className="font-semibold text-lg tracking-tight">Brand Builder</h1>
        </div>
        <div className="ml-auto flex items-center gap-4 text-xs font-mono text-gray-500 uppercase tracking-widest">
          <span>v1.0.0</span>
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full p-6 md:p-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          
          {/* Left Column: Input & Spec */}
          <div className="lg:col-span-4 space-y-8">
            <section className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-mono text-gray-400 uppercase tracking-widest">
                <Box size={14} />
                <span>Product Definition</span>
              </div>
              <div className="space-y-3">
                <textarea
                  value={productInput}
                  onChange={(e) => setProductInput(e.target.value)}
                  placeholder="Describe your product (e.g., 'A minimalist ceramic watch with a matte black finish')..."
                  className="w-full h-32 p-4 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-accent focus:border-transparent outline-none transition-all resize-none text-sm"
                />
                <button
                  onClick={generateBrandAssets}
                  disabled={isGeneratingSpec || !productInput.trim()}
                  className="w-full py-3 bg-brand-ink text-white rounded-xl font-medium flex items-center justify-center gap-2 hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {isGeneratingSpec ? (
                    <>
                      <Loader2 className="animate-spin" size={18} />
                      Analyzing Brand...
                    </>
                  ) : (
                    <>
                      <Sparkles size={18} />
                      Generate Brand Assets
                    </>
                  )}
                </button>
              </div>
            </section>

            <AnimatePresence>
              {detailedSpec && (
                <motion.section
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-4"
                >
                  <div className="flex items-center gap-2 text-xs font-mono text-gray-400 uppercase tracking-widest">
                    <Info size={14} />
                    <span>Visual Specification</span>
                  </div>
                  <div className="p-5 bg-white border border-gray-100 rounded-2xl text-sm leading-relaxed text-gray-600">
                    <div className="prose prose-sm max-w-none prose-p:my-1 prose-ul:my-1 prose-li:my-0.5">
                      <Markdown>{detailedSpec}</Markdown>
                    </div>
                  </div>
                </motion.section>
              )}
            </AnimatePresence>

            {error && (
              <div className="p-4 bg-red-50 border border-red-100 text-red-600 rounded-xl text-xs flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-red-600" />
                {error}
              </div>
            )}
          </div>

          {/* Right Column: Assets Grid */}
          <div className="lg:col-span-8">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2 text-xs font-mono text-gray-400 uppercase tracking-widest">
                <Layout size={14} />
                <span>Generated Assets</span>
              </div>
              {assets.some(a => a.imageUrl) && (
                <button 
                  onClick={() => setAssets(INITIAL_ASSETS)}
                  className="text-xs text-gray-400 hover:text-brand-ink flex items-center gap-1 transition-colors"
                >
                  <RefreshCw size={12} />
                  Reset
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {assets.map((asset, index) => (
                <motion.div
                  key={asset.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: index * 0.1 }}
                  className={`glass-card overflow-hidden group relative ${asset.type === 'billboard' ? 'md:col-span-2' : ''}`}
                >
                  <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-white/50">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-gray-50 rounded-lg text-gray-400 group-hover:text-brand-accent transition-colors">
                        {asset.type === 'billboard' && <ImageIcon size={16} />}
                        {asset.type === 'newspaper' && <Newspaper size={16} />}
                        {asset.type === 'social' && <Share2 size={16} />}
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold">{asset.title}</h3>
                        <p className="text-[10px] text-gray-400 uppercase tracking-wider">{asset.aspectRatio} Aspect</p>
                      </div>
                    </div>
                    {asset.imageUrl && (
                      <button className="p-2 text-gray-400 hover:text-brand-ink transition-colors">
                        <Download size={14} />
                      </button>
                    )}
                  </div>

                  <div 
                    className="relative bg-gray-50 flex items-center justify-center overflow-hidden"
                    style={{ aspectRatio: asset.aspectRatio }}
                  >
                    {asset.loading ? (
                      <div className="flex flex-col items-center gap-3 text-gray-400">
                        <Loader2 className="animate-spin" size={24} />
                        <span className="text-[10px] font-mono uppercase tracking-widest animate-pulse">Rendering Medium...</span>
                      </div>
                    ) : asset.imageUrl ? (
                      <motion.img
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        src={asset.imageUrl}
                        alt={asset.title}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : asset.error ? (
                      <div className="text-center p-6">
                        <p className="text-xs text-red-500 mb-2">{asset.error}</p>
                        <button 
                          onClick={generateBrandAssets}
                          className="text-[10px] font-mono uppercase tracking-widest text-brand-accent hover:underline"
                        >
                          Retry
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-gray-300">
                        <ImageIcon size={32} strokeWidth={1} />
                        <span className="text-[10px] font-mono uppercase tracking-widest">Awaiting Generation</span>
                      </div>
                    )}
                  </div>
                  
                  <div className="p-4 bg-white/30 backdrop-blur-sm">
                    <p className="text-[11px] text-gray-500 leading-relaxed">
                      {asset.description}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-gray-200 p-6 text-center">
        <p className="text-[10px] font-mono text-gray-400 uppercase tracking-[0.2em]">
          Powered by Nano-Banana & Gemini 3 Flash
        </p>
      </footer>
    </div>
  );
}

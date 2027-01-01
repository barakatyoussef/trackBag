import { supabase } from '../config/supabase';

const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY;

export async function analyzeBagAndMatch(base64Image, fallbackMeta = {}) {
  let extracted = {
    color: fallbackMeta.color || 'Noir',
    brand: fallbackMeta.brand || 'Non identifiée',
    bag_type: fallbackMeta.bag_type || 'Valise rigide',
    distinguishing_features: 'Coque rigide, 4 roues pivotantes',
  };

  // 1. Extraction visuelle via API Computer Vision (si clé configurée dans .env)
  if (GEMINI_API_KEY && base64Image) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: 'Analyse cette photo de bagage et réponds UNIQUEMENT en français et en JSON valide avec les clés exactes : {"color": "...", "brand": "...", "bag_type": "...", "distinguishing_features": "..."}. Si la marque n est pas visible, écris "Non détectée".',
                  },
                  {
                    inline_data: {
                      mime_type: 'image/jpeg',
                      data: base64Image,
                    },
                  },
                ],
              },
            ],
          }),
        }
      );

      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        extracted = { ...extracted, ...JSON.parse(jsonMatch[0]) };
      }
    } catch (err) {
      console.warn('Fallback attributs par défaut:', err.message);
    }
  }

  // 2. Comparaison avec les bagages trouvés sans étiquette dans Supabase
  let bestMatches = [];
  try {
    const { data: foundBags, error } = await supabase
      .from('bagages')
      .select('id, photo_url, color, brand, bag_type, location_label, created_at')
      .eq('is_tagless', true)
      .is('reclamation_id', null);

    if (!error && Array.isArray(foundBags)) {
      bestMatches = foundBags
        .map((bag) => {
          let score = 35;
          if (bag.color && bag.color.toLowerCase() === extracted.color.toLowerCase()) score += 35;
          if (bag.bag_type && bag.bag_type.toLowerCase() === extracted.bag_type.toLowerCase()) score += 20;
          if (bag.brand && bag.brand.toLowerCase() === extracted.brand.toLowerCase()) score += 10;
          return { ...bag, similarityScore: Math.min(score, 98) };
        })
        .filter((b) => b.similarityScore >= 55)
        .sort((a, b) => b.similarityScore - a.similarityScore)
        .slice(0, 3);
    }
  } catch (err) {
    console.warn('Erreur matching Supabase:', err.message);
  }

  return {
    attributes: extracted,
    matches: bestMatches,
  };
}

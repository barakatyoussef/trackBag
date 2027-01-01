import { supabase } from "../config/supabase";

const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY;

/**
 * 1. Analyse d'image via API Computer Vision (Gemini Vision)
 * Extrait les attributs visuels structurés d'un bagage à partir de sa photo.
 */
export async function extractBagAttributesWithVision(photoBase64) {
  if (!GEMINI_API_KEY) {
    throw new Error("Clé API Gemini manquante dans .env (EXPO_PUBLIC_GEMINI_API_KEY).");
  }
  if (!photoBase64) {
    throw new Error("Image invalide : données base64 manquantes.");
  }

  const prompt = `Tu es un système expert de reconnaissance visuelle de bagages en aéroport (BagTrack AI).
Analyse cette photo de bagage et réponds UNIQUEMENT avec un objet JSON valide sans markdown contenant exactement ces clés :
{
  "color": "Couleur principale précise (ex: Marron, Noir, Rose gold, Bleu marine, Gris, Rouge)",
  "bag_type": "Type précis du bagage (ex: Valise cabine, Valise rigide, Valise souple, Sac de voyage)",
  "brand": "Identifie la marque du bagage à partir du logo, de la plaque métallique, des finitions ou du modèle (ex: Samsonite, Delsey, Tumi, Rimowa, Louis Vuitton, American Tourister) ; mets 'Non identifiée' uniquement si vraiment aucun indice n'existe",
  "material": "Matière principale (ex: Cuir, Polycarbonate, Tissu, ABS)",
  "distinctive_features": "Courte description des détails visuels (poignée, sangles, roulettes, texture)"
}`;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: "image/jpeg",
                  data: photoBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    },
  );

  const json = await response.json();

  if (!response.ok) {
    const apiMsg = json?.error?.message || `Erreur HTTP ${response.status}`;
    throw new Error(`API Gemini Vision : ${apiMsg}`);
  }

  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error("Réponse vide de l'API Vision.");
  }

  const cleaned = rawText.replace(/```json|```/g, "").trim();
  const parsed = JSON.parse(cleaned);

  return {
    color: parsed.color || "Non précisée",
    bag_type: parsed.bag_type || "Valise",
    brand: parsed.brand || "Non identifiée",
    material: parsed.material || "Non précisée",
    distinctive_features: parsed.distinctive_features || "",
  };
}

/**
 * 2. Calcul du Score de Similarité (0% à 100%) entre deux bagages
 * Pondération : Couleur (35%) + Type (25%) + Marque (20%) + Détails/Matière (20%)
 */
export function computeBagSimilarity(bagA, bagB) {
  let score = 0;

  const norm = (v) => (v || "").toString().trim().toLowerCase();

  const colorA = norm(bagA.color);
  const colorB = norm(bagB.color);
  if (colorA && colorB) {
    if (colorA === colorB) {
      score += 35;
    } else if (colorA.includes(colorB) || colorB.includes(colorA)) {
      score += 22;
    }
  }

  const typeA = norm(bagA.bag_type);
  const typeB = norm(bagB.bag_type);
  if (typeA && typeB) {
    if (typeA === typeB) {
      score += 25;
    } else if (typeA.includes("valise") && typeB.includes("valise")) {
      score += 15;
    }
  }

  const brandA = norm(bagA.brand);
  const brandB = norm(bagB.brand);
  if (
    brandA &&
    brandB &&
    brandA !== "non identifiée" &&
    brandB !== "non identifiée"
  ) {
    if (brandA === brandB) {
      score += 20;
    }
  } else {
    // Score neutre partiel si la marque n'est pas lisible sur la photo
    score += 10;
  }

  // Comparaison des mots-clés descriptifs / matière
  const textA = `${norm(bagA.material)} ${norm(bagA.distinctive_features)}`;
  const textB = `${norm(bagB.material)} ${norm(bagB.distinctive_features)}`;
  const wordsA = textA.split(/[\s,.-]+/).filter((w) => w.length > 3);
  const wordsB = new Set(textB.split(/[\s,.-]+/).filter((w) => w.length > 3));

  if (wordsA.length > 0 && wordsB.size > 0) {
    let common = 0;
    wordsA.forEach((w) => {
      if (wordsB.has(w)) common += 1;
    });
    const ratio = Math.min(1, common / Math.max(2, wordsA.length));
    score += Math.round(ratio * 20);
  } else {
    score += 10;
  }

  return Math.min(99, Math.max(15, score));
}

/**
 * 3. Côté Passager (Écran 3 - NewClaimScreen) :
 * Extrait les attributs de la valise perdue et cherche les correspondances
 * parmi les bagages trouvés sans propriétaire (reclamation_id IS NULL).
 */
export async function analyzeBagAndMatch(photoBase64, fallbackHints = {}) {
  const attributes = await extractBagAttributesWithVision(
    photoBase64,
    fallbackHints,
  );

  const { data: foundBags, error } = await supabase
    .from("bagages")
    .select("*")
    .is("reclamation_id", null);

  if (error || !foundBags) {
    return { attributes, matches: [] };
  }

  const matches = foundBags
    .map((bag) => {
      const bagAttrs = {
        color: bag.color,
        bag_type: bag.bag_type,
        brand: bag.brand,
        material: bag.ai_tags?.material,
        distinctive_features: bag.ai_tags?.distinctive_features,
      };
      const similarityScore = computeBagSimilarity(attributes, bagAttrs);
      return {
        id: bag.id,
        similarityScore,
        color: bag.color,
        bag_type: bag.bag_type,
        brand: bag.brand,
        found_at: bag.ai_tags?.found_at || "Magasin Bagages Escale",
        distinctive_features: bag.ai_tags?.distinctive_features || "",
      };
    })
    .filter((m) => m.similarityScore >= 55)
    .sort((a, b) => b.similarityScore - a.similarityScore);

  return { attributes, matches };
}

/**
 * 4. Côté Agent d'Escale (Écran 6 - Console Admin / TC-04) :
 * Quand un agent photographie un bagage trouvé sans étiquette, compare avec
 * toutes les réclamations ouvertes ('registered') et suggère les meilleurs dossiers PIR.
 */
export async function matchFoundBagWithClaims(photoBase64, fallbackHints = {}) {
  const attributes = await extractBagAttributesWithVision(
    photoBase64,
    fallbackHints,
  );

  const { data: openClaims, error } = await supabase
    .from("reclamations")
    .select("id, code_pir, flight_number, pnr, status, bagages(*)")
    .eq("status", "registered");

  if (error || !openClaims) {
    return { attributes, suggestions: [] };
  }

  const suggestions = [];
  openClaims.forEach((claim) => {
    const claimBag = Array.isArray(claim.bagages)
      ? claim.bagages[0]
      : claim.bagages;
    if (!claimBag) return;

    const similarityScore = computeBagSimilarity(attributes, {
      color: claimBag.color,
      bag_type: claimBag.bag_type,
      brand: claimBag.brand,
      material: claimBag.ai_tags?.material,
      distinctive_features: claimBag.ai_tags?.distinctive_features,
    });

    if (similarityScore >= 50) {
      suggestions.push({
        reclamationId: claim.id,
        codePir: claim.code_pir,
        flightNumber: claim.flight_number,
        pnr: claim.pnr,
        bagageId: claimBag.id,
        similarityScore,
        matchedColor: claimBag.color,
        matchedType: claimBag.bag_type,
        matchedBrand: claimBag.brand,
      });
    }
  });

  suggestions.sort((a, b) => b.similarityScore - a.similarityScore);
  return { attributes, suggestions };
}

/**
 * 5. Validation d'une suggestion de matching IA par l'Agent d'Escale (Écran 6 / TC-04 & TC-05)
 */
export async function validateAiSuggestion({
  reclamationId,
  foundAttributes,
  airportLat = 33.3675,
  airportLng = -7.5898,
  locationLabel = "Aéroport Mohammed V (CMN) - Bagage localisé (IA)",
}) {
  // 1. Enregistrer le bagage trouvé sans étiquette et le rattacher au dossier PIR
  const { error: bagError } = await supabase.from("bagages").insert({
    reclamation_id: reclamationId,
    is_tagless: true,
    color: foundAttributes?.color || "Non précisée",
    brand: foundAttributes?.brand || "Non identifiée",
    bag_type: foundAttributes?.bag_type || "Valise",
    ai_tags: foundAttributes || {},
  });

  if (bagError) {
    throw new Error(`Erreur enregistrement bagage : ${bagError.message}`);
  }

  // 2. Mettre à jour le statut de la réclamation vers 'located' (Temps Réel E4)
  const { data, error: recError } = await supabase
    .from("reclamations")
    .update({
      status: "located",
      current_lat: airportLat,
      current_lng: airportLng,
      location_label: locationLabel,
    })
    .eq("id", reclamationId)
    .select()
    .single();

  if (recError) {
    throw new Error(`Erreur mise à jour statut : ${recError.message}`);
  }

  return data;
}

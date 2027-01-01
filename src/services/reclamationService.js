import { supabase } from '../config/supabase';

function generatePirCode(flightNumber) {
  const cleanFlight = (flightNumber || 'AT000').replace(/\s+/g, '').toUpperCase();
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  return `CMN${cleanFlight}${randomDigits}`;
}

function base64ToUint8Array(base64) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  const padLen = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  const bufferLength = (clean.length * 3) / 4 - padLen;
  const bytes = new Uint8Array(bufferLength);

  let p = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const enc1 = chars.indexOf(clean[i]);
    const enc2 = chars.indexOf(clean[i + 1]);
    const enc3 = chars.indexOf(clean[i + 2]);
    const enc4 = chars.indexOf(clean[i + 3]);

    bytes[p++] = (enc1 << 2) | (enc2 >> 4);
    if (enc3 !== 64 && enc3 !== -1) {
      bytes[p++] = ((enc2 & 15) << 4) | (enc3 >> 2);
    }
    if (enc4 !== 64 && enc4 !== -1) {
      bytes[p++] = ((enc3 & 3) << 6) | enc4;
    }
  }
  return bytes;
}

async function uploadBagPhoto(photoBase64, userId) {
  if (!photoBase64) return null;

  const fileBytes = base64ToUint8Array(photoBase64);
  const fileName = `${userId}/${Date.now()}.jpg`;

  const { error: uploadError } = await supabase.storage
    .from('bagages-photos')
    .upload(fileName, fileBytes, {
      contentType: 'image/jpeg',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Erreur upload photo : ${uploadError.message}`);
  }

  const { data: publicUrlData } = supabase.storage
    .from('bagages-photos')
    .getPublicUrl(fileName);

  return publicUrlData.publicUrl;
}

export async function createReclamation({
  passengerId,
  flightNumber,
  pnr,
  bagTagNumber,
  isTagless,
  deliveryAddress,
  photoBase64,
  aiAttributes,
}) {
  const codePir = generatePirCode(flightNumber);

  // 1. Upload de la vraie image JPEG vers Supabase Storage
  const photoUrl = await uploadBagPhoto(photoBase64, passengerId);

  // 2. Création du dossier PIR dans 'reclamations'
  const { data: reclamation, error: recError } = await supabase
    .from('reclamations')
    .insert({
      code_pir: codePir,
      passenger_id: passengerId,
      flight_number: flightNumber.trim().toUpperCase(),
      pnr: pnr.trim().toUpperCase(),
      delivery_address: deliveryAddress?.trim() || null,
      status: 'registered',
    })
    .select()
    .single();

  if (recError) {
    throw new Error(`Erreur création réclamation : ${recError.message}`);
  }

  // 3. Création du bagage associé dans 'bagages'
  const { data: bagage, error: bagError } = await supabase
    .from('bagages')
    .insert({
      reclamation_id: reclamation.id,
      bag_tag_number: isTagless ? null : bagTagNumber.trim(),
      is_tagless: Boolean(isTagless),
      photo_url: photoUrl,
      color: aiAttributes?.color || null,
      brand: aiAttributes?.brand || null,
      bag_type: aiAttributes?.bag_type || null,
      ai_tags: aiAttributes || {},
    })
    .select()
    .single();

  if (bagError) {
    throw new Error(`Erreur enregistrement bagage : ${bagError.message}`);
  }

  return { reclamation, bagage };
}

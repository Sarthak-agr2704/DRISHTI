/* DRISHTI 3.0 Internationalisation (English, Hindi, Odia)
 * Note: Hindi and Odia translations are draft machine-assisted strings and should be
 * reviewed by native speakers before field deployment.
 */
(function(root,factory){
  if(typeof module!=='undefined'&&module.exports) module.exports=factory();
  else root.DrishtiI18n=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';

  const MESSAGES={
    en:{
      brand:'DRISHTI',
      tagline:'Seeing Beyond Blind Spots',
      navAudit:'Audit',
      navStudio:'Studio',
      navCompare:'Compare',
      navSites:'Sites',
      disclaimer:'Simulation and site screening only. Qualified engineering review required.',
      play:'Play',
      pause:'Pause',
      restart:'Restart',
      jumpFirstView:'Jump to first view',
      forkHere:'Fork here',
      restoreBaseline:'Restore baseline',
      undo:'Undo',
      redo:'Redo',
      exportJson:'Export JSON',
      print:'Print',
      overhead:'Overhead view',
      driverView:'Driver / rider eye view',
      pedView:'Pedestrian view',
      xrayLabel:'Analysis overlay (X-ray)',
      hidden:'Hidden',
      visible:'Visible',
      partial:'Partly visible',
      noOverlap:'No predicted overlap within horizon',
      stopsBefore:'Stops before crossing',
      needsReview:'Needs engineering review',
      translationNote:'English (primary reference)'
    },
    hi:{
      brand:'DRISHTI',
      tagline:'अंधे मोड़ों से आगे देखें',
      navAudit:'ऑडिट',
      navStudio:'स्टूडियो',
      navCompare:'तुलना',
      navSites:'स्थल',
      disclaimer:'केवल सिमुलेशन और स्थल स्क्रीनिंग के लिए। योग्य इंजीनियर की समीक्षा आवश्यक है।',
      play:'चलाएं',
      pause:'रोकें',
      restart:'पुनः शुरू',
      jumpFirstView:'पहली दृष्टि पर जाएं',
      forkHere:'यहाँ शाखा बनाएं',
      restoreBaseline:'बेसलाइन पुनर्स्थापित करें',
      undo:'पूर्ववत',
      redo:'फिर से करें',
      exportJson:'JSON निर्यात',
      print:'प्रिंट',
      overhead:'ऊपरी दृश्य',
      driverView:'चालक / सवार दृश्य',
      pedView:'पैदल यात्री दृश्य',
      xrayLabel:'विश्लेषण ओवरले (X-ray)',
      hidden:'छुपा हुआ',
      visible:'दृश्यमान',
      partial:'आंशिक दृश्यमान',
      noOverlap:'अवधि में कोई अनुमानित टकराव नहीं',
      stopsBefore:'क्रॉसिंग से पहले रुकता है',
      needsReview:'इंजीनियरिंग समीक्षा आवश्यक',
      translationNote:'हिन्दी ड्राफ्ट अनुवाद — स्थानीय समीक्षा आवश्यक'
    },
    or:{
      brand:'DRISHTI',
      tagline:'ଅନ୍ଧା ବିନ୍ଦୁ ଆଗକୁ ଦେଖନ୍ତୁ',
      navAudit:'ଅଡିଟ୍',
      navStudio:'ଷ୍ଟୁଡିଓ',
      navCompare:'ତୁଳନା',
      navSites:'ସ୍ଥଳ',
      disclaimer:'କେବଳ ସିମୁଲେସନ୍ ଓ ସ୍ଥଳ ଯାଞ୍ଚ ପାଇଁ। ଯୋଗ୍ୟ ଯନ୍ତ୍ରୀଙ୍କ ସମୀକ୍ଷା ଆବଶ୍ୟକ।',
      play:'ଚଲାନ୍ତୁ',
      pause:'ରୋକନ୍ତୁ',
      restart:'ପୁଣି ଆରମ୍ଭ',
      jumpFirstView:'ପ୍ରଥମ ଦୃଶ୍ୟକୁ ଯାଆନ୍ତୁ',
      forkHere:'ଏଠାରେ ଶାଖା କରନ୍ତୁ',
      restoreBaseline:'ମୂଳ ସ୍ଥିତି ଫେରାନ୍ତୁ',
      undo:'ପୂର୍ବବତ',
      redo:'ପୁଣି କରନ୍ତୁ',
      exportJson:'JSON ରପ୍ତାନି',
      print:'ପ୍ରିଣ୍ଟ',
      overhead:'ଉପର ଦୃଶ୍ୟ',
      driverView:'ଚାଳକ ଦୃଶ୍ୟ',
      pedView:'ପଦଯାତ୍ରୀ ଦୃଶ୍ୟ',
      xrayLabel:'ବିଶ୍ଳେଷଣ ଓଭରଲେ (X-ray)',
      hidden:'ଲୁକ୍କାୟିତ',
      visible:'ଦୃଶ୍ୟମାନ',
      partial:'ଆଂଶିକ ଦୃଶ୍ୟମାନ',
      noOverlap:'କୌଣସି ଅନୁମାନିତ ଧକ୍କା ନାହିଁ',
      stopsBefore:'କ୍ରସିଂ ପୂର୍ବରୁ ଅଟକିଯାଏ',
      needsReview:'ଯାନ୍ତ୍ରିକ ସମୀକ୍ଷା ଆବଶ୍ୟକ',
      translationNote:'ଓଡ଼ିଆ ଡ୍ରାଫ୍ଟ ଅନୁବାଦ — ସ୍ଥାନୀୟ ସମୀକ୍ଷା ଆବଶ୍ୟକ'
    }
  };

  const LANGS=['en','hi','or'];
  const LANG_LABELS={en:'English',hi:'हिन्दी',or:'ଓଡ଼ିଆ'};

  function t(lang,key){
    const dict=MESSAGES[lang]||MESSAGES.en;
    return dict[key]||MESSAGES.en[key]||key;
  }

  return {MESSAGES,LANGS,LANG_LABELS,t};
});

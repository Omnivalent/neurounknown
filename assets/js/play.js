// NeuroUnknown practice page, version 4.19: the catheter game with decision steps, find the point, and steps in order. English texts are the keys of the
// page dictionary (i18n/ui.json); the decision steps come translated from assets/data/arena*.json (src/neurounknown/arena_q.py). The 3D model is the one of Tests & Procedures (moved here while the page is open).
(function () {
  'use strict';
  var N = window.NUPL, A = N.A, DX = N.DX, esc = N.esc, $ = function (i) { return document.getElementById(i); }, KEY = 'nu-play1';
  var best = {}; try { best = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(best)); } catch (e) {} }

  // ---- vessels a wire can end up in: [name, what it is, card in the atlas]
  var W = {
    iia: ['Internal iliac artery', 'It supplies the organs of the pelvis and the buttock.', 'internal_iliac_artery'],
    cia_l: ['Left common iliac artery', 'You crossed the fork of the aorta and are on the way down into the other leg.', 'common_iliac_artery'],
    ren_r: ['Right renal artery', 'It supplies the right kidney.', 'renal_artery'], ren_l: ['Left renal artery', 'It supplies the left kidney.', 'renal_artery'],
    sma: ['Superior mesenteric artery', 'It supplies the small bowel and the first half of the large bowel.', 'superior_mesenteric_artery'],
    coel: ['Coeliac trunk', 'It supplies the stomach, the liver and the spleen.', 'coeliac_trunk'],
    lsa: ['Left subclavian artery', 'It runs to the left arm and also gives the left vertebral artery to the brain.', 'subclavian_artery'],
    lcc: ['Left common carotid artery', 'It supplies the left side of the head and the brain. Every wire near the brain vessels carries a risk of stroke.', 'common_carotid'],
    bct: ['Brachiocephalic trunk', 'It leads to the right arm and the right side of the head.', 'brachiocephalic_trunk'],
    rca: ['Right coronary artery', 'It runs in the groove between the right atrium and the right ventricle.', 'heart'],
    lca: ['Left coronary artery', 'It supplies most of the left ventricle. The valve lies just below its opening.', 'heart'],
    cx: ['Circumflex branch', 'It turns to the back of the heart, in the groove between the left atrium and the left ventricle.', 'heart'],
    lv: ['Left ventricle', 'You passed the aortic valve. The coronary arteries leave just above it.', 'heart'],
    deepb: ['Deep brachial artery', 'It winds round the back of the humerus, together with the radial nerve.', 'axillary_branches'],
    ita: ['Internal thoracic artery', 'It runs down behind the ribs beside the breastbone. The left one is often used for a bypass.', 'chest_wall_arteries'],
    rcc: ['Right common carotid artery', 'It supplies the right side of the head and the brain. Every wire near the brain vessels carries a risk of stroke.', 'common_carotid'],
    dao: ['Descending aorta', 'It leads down to the belly and the legs. The heart lies in the other direction.', 'thoracic_aorta'],
    asc: ['Ascending aorta', 'It leads down to the heart. The way to the brain starts at the top of the arch.', 'aortic_arch'],
    rsa: ['Right subclavian artery', 'It leads to the right arm.', 'subclavian_artery'],
    eca: ['External carotid artery', 'It supplies the face and the scalp, not the brain.', 'eca'],
    oph: ['Ophthalmic artery', 'It supplies the eye.', 'ophthalmic'],
    aca: ['Anterior cerebral artery', 'It supplies the inner side of the frontal lobe, with the leg area.', 'aca_a1'],
    mca: ['Middle cerebral artery', 'It supplies the outer side of the brain. The aneurysm lies in the midline.', 'mca_m1'],
    scv: ['Right subclavian vein', 'It comes from the right arm.', 'subclavian_vein'],
    bcv_l: ['Left brachiocephalic vein', 'It crosses behind the breastbone and comes from the left side of the head and the left arm.', 'brachiocephalic_vein'],
    bcv_r: ['Right brachiocephalic vein', 'It comes from the right side of the head and the right arm.', 'brachiocephalic_vein'],
    ijv_l: ['Left internal jugular vein', 'It comes down from the head. The lead would run up the neck.', 'internal_jugular_vein'],
    azy: ['Azygos vein', 'It collects blood from the chest wall and joins the superior vena cava from behind.', 'azygos_veins'],
    svc: ['Superior vena cava', 'You passed through the right atrium and are on the way up to the neck.', 'great_vessels'],
    ivc: ['Inferior vena cava', 'You passed through the right atrium and are on the way down to the belly.', 'inferior_vena_cava'],
    cs: ['Coronary sinus', 'The large vein of the heart itself. Leads for the left ventricle are placed through it.', 'heart'],
    rva: ['Tip of the right ventricle', 'A dead end for this route. The way out leads up to the pulmonary valve.', 'heart'],
    rvo: ['Pulmonary trunk', 'You left the right ventricle through the pulmonary valve.', 'great_vessels'],
    lpa: ['Left pulmonary artery', 'It leads to the left lung. The balloon often floats to the right, and this route ends there.', 'pulmonary_vessels'],
    iiv: ['Internal iliac vein', 'It collects blood from the pelvis.', 'iliac_veins'],
    civ_l: ['Left common iliac vein', 'You crossed to the other side and are on the way down into the left leg.', 'iliac_veins'],
    rv_r: ['Right renal vein', 'It comes from the right kidney.', 'inferior_vena_cava'], rv_l: ['Left renal vein', 'It comes from the left kidney and crosses in front of the aorta.', 'inferior_vena_cava'],
    hv: ['Right hepatic vein', 'It comes from the liver and joins just below the diaphragm.', 'hepatic_veins'],
    tv: ['Right ventricle', 'You passed the tricuspid valve. The left atrium lies behind the wall between the atria.', 'heart'],
    mv: ['Left ventricle', 'You passed the mitral valve. The pulmonary veins open at the back of the left atrium.', 'heart'],
    fv: ['Femoral vein', 'It leads to the right side of the heart. In the groin it lies on the inner side of the artery.', 'deep_leg_veins'],
    fa: ['Femoral artery', 'It leads to the aorta. In the groin it lies between the vein (inner side) and the nerve (outer side).', 'femoral_artery'],
    fn: ['Femoral nerve', 'It lies on the outer side of the artery and must not be hit.', 'femoral_nerve'],
    ra: ['Radial artery', '', 'radial_artery'], ua: ['Ulnar artery', 'It lies on the little finger side, next to the ulnar nerve.', 'ulnar_artery'],
    ijv: ['Internal jugular vein', '', 'internal_jugular_vein'], cca: ['Common carotid artery', 'It lies deeper and closer to the midline than the vein. A hole here can bleed badly.', 'common_carotid'],
    ta_up: ['Thoracic aorta', 'You passed the coeliac trunk and are on the way up to the heart.', 'thoracic_aorta'],
    aorta_up: ['Abdominal aorta', 'It leads up towards the heart. The other leg lies on the far side of the fork of the aorta.', 'abdominal_aorta'],
    spl: ['Splenic artery', 'It runs along the upper edge of the pancreas to the spleen.', 'splenic_artery'],
    lga: ['Left gastric artery', 'It supplies the upper stomach and the lower end of the oesophagus.', 'gastric_arteries'],
    gda: ['Gastroduodenal artery', 'It runs down behind the duodenum. A drug for the liver must not flow into it.', 'pancreatic_arteries'],
    lha: ['Left hepatic artery', 'It supplies the left part of the liver. The tumour lies on the right.', 'hepatic_artery'],
    pha: ['Proper hepatic artery', 'It leads up to the liver. The bleeding ulcer lies below, in the duodenum.', 'hepatic_artery'],
    iia_l: ['Left internal iliac artery', 'It supplies the organs of the pelvis and the buttock, not the leg.', 'internal_iliac_artery'],
    dfa: ['Deep femoral artery', 'It supplies the muscles of the thigh. The way to the knee runs further towards the inner side.', 'deep_femoral_artery'],
    arch_on: ['Aortic arch', 'You passed the left subclavian artery. The vertebral artery leaves from it.', 'aortic_arch'],
    ita_l: ['Left internal thoracic artery', 'It runs down behind the ribs beside the breastbone. It is often used for a bypass on the heart.', 'chest_wall_arteries'],
    arm_l: ['Left subclavian artery', 'It leads on to the left arm. The vertebral artery leaves it earlier and runs up the neck.', 'subclavian_artery'],
    pica: ['Posterior inferior cerebellar artery', 'It supplies the lower side of the cerebellum and part of the brainstem.', 'pica'],
    va_r: ['Right vertebral artery', 'Both vertebral arteries join to form the basilar artery. You are on the way down on the other side.', 'vertebral'],
    ica: ['Internal carotid artery', 'It leads to the eye and the brain. The covering of the brain is supplied from the external carotid artery.', 'ica_cervical'],
    fac: ['Facial artery', 'It winds round the lower jaw to the face.', 'facial'],
    sta: ['Superficial temporal artery', 'It runs in front of the ear to the scalp. You can feel its pulse at the temple.', 'superficial_temporal'],
    mx_on: ['Maxillary artery', 'It leads on to the upper jaw and the nose. The middle meningeal artery leaves it earlier.', 'maxillary'],
    tv2: ['Right ventricle', 'You passed the tricuspid valve. This route does not lead through the right ventricle.', 'heart'],
    ivc_on: ['Inferior vena cava', 'You passed the opening of the hepatic veins and are on the way down to the legs.', 'inferior_vena_cava'],
    ivc_up: ['Inferior vena cava', 'You passed the opening of the left renal vein and are on the way up to the heart.', 'inferior_vena_cava'],
    hv_out: ['Outer part of the right hepatic vein', 'Here you are far away from the large branches of the portal vein.', 'hepatic_veins'],
    pv_in: ['Branch of the portal vein in the liver', 'It leads deeper into the liver. The way to the main trunk runs in the other direction.', 'portal_vein'],
    tvl: ['Left testicular vein', 'It comes up from the testis and joins the left renal vein. In women the ovarian vein joins here.', 'testicular_vessels'],
    rv_kid: ['Left renal vein, near the kidney', 'You passed the opening of the suprarenal vein.', 'inferior_vena_cava'],
    sig: ['Sigmoid sinus', 'It carries the blood of the brain to the neck vein. The petrosal sinus joins just below it.', 'sigmoid_sinus'],
    lpv: ['Left pulmonary vein', 'It brings blood back from the left lung. The mitral valve lies in front and below.', 'pulmonary_vessels'],
    gcv: ['Great cardiac vein', 'It leads on to the front of the heart. The lead belongs on the side wall of the left ventricle.', 'heart'],
    eso: ['Oesophagus', 'The tube to the stomach. It lies behind the windpipe.', 'oesophagus'],
    tra: ['Windpipe', 'You passed between the vocal cords. A tube for the stomach must never lie here.', 'airways'],
    lmb: ['Left main bronchus', 'It is longer and leaves at a flatter angle than the right one.', 'airways'],
    rul: ['Right upper lobe bronchus', 'It leaves the right main bronchus very early.', 'airways'],
    rml: ['Middle lobe bronchus', 'It runs forward to the middle lobe of the right lung.', 'airways'],
    fundus: ['Upper part of the stomach (fundus)', 'A dead end above the opening of the oesophagus. It is inspected by bending the tip backwards.', 'stomach'],
    duo_on: ['Duodenum', 'You passed the papilla, the small opening of the bile duct.', 'small_bowel'],
    wirsung: ['Pancreatic duct', 'It opens at the same papilla. Dye or a wire in it can cause pancreatitis.', 'pancreatic_duct'],
    ur_r: ['Right ureter', 'It comes from the right kidney. The stone lies on the left.', 'ureter'],
    dome: ['Top of the bladder', 'A dead end. The openings of the ureters lie at the back near the outlet.', 'bladder']
  };
  var G1 = ['Common iliac artery', 'Abdominal aorta', 'Abdominal aorta, straight on', 'Thoracic aorta'], V1 = ['Common iliac vein', 'Inferior vena cava', 'Inferior vena cava, straight on'];
  var FEM = ['Femoral and external iliac artery', 'Common iliac artery', 'Abdominal aorta', 'Thoracic aorta'], FEV = ['Femoral and external iliac vein', 'Common iliac vein', 'Inferior vena cava'];
  // missions: route, first question, names of the right way at each fork, parts of the route, procedure page
  var M = [
    { id: 'coronary-wrist', way: 'cor_rad', n: 'Heart attack: through the wrist', to: 'Left anterior descending artery', d: 'A coronary artery is blocked. Bring the wire from the right wrist into the left anterior descending artery.', acc: 'wrist', want: 'ra', on: ['Axillary artery', 'Brachiocephalic trunk', 'Ascending aorta', 'Left coronary artery', 'Left anterior descending artery'], st: ['Radial artery', 'Brachial, axillary and subclavian artery', 'Brachiocephalic trunk', 'Ascending aorta', 'Left coronary artery', 'Left anterior descending artery'], pg: 'pci', lv: 1 },
    { id: 'coronary-groin', way: 'cor_fem', n: 'Heart attack: through the groin', to: 'Left anterior descending artery', d: 'The same goal by the longer way: from the right groin, up the aorta and round the arch.', acc: 'groin', want: 'fa', on: G1.concat(['Ascending aorta', 'Left coronary artery', 'Left anterior descending artery']), st: FEM.concat(['Aortic arch and ascending aorta', 'Left coronary artery', 'Left anterior descending artery']), pg: 'pci', lv: 2 },
    { id: 'right-heart-neck', way: 'rh_jug', n: 'Right heart catheter: through the neck', to: 'Right pulmonary artery', d: 'Measure the pressures in the right side of the heart. Watch how the curve changes from chamber to chamber.', acc: 'neck', want: 'ijv', vein: 1, pr: 1, on: ['Right brachiocephalic vein', 'Superior vena cava', 'Right ventricle, through the tricuspid valve', 'Pulmonary trunk, through the pulmonary valve', 'Right pulmonary artery'], st: ['Internal jugular vein', 'Brachiocephalic vein', 'Superior vena cava', 'Right atrium', 'Right ventricle', 'Pulmonary artery'], pg: 'rhc', lv: 1 },
    { id: 'right-heart-groin', way: 'rh_fem', n: 'Right heart catheter: through the groin', to: 'Right pulmonary artery', d: 'The same measurement, but from the right groin through the inferior vena cava.', acc: 'groin', want: 'fv', vein: 1, pr: 1, on: V1.concat(['Right atrium', 'Right ventricle, through the tricuspid valve', 'Pulmonary trunk, through the pulmonary valve', 'Right pulmonary artery']), st: FEV.concat(['Right atrium', 'Right ventricle', 'Pulmonary artery']), pg: 'rhc', lv: 2 },
    { id: 'stroke', way: 'stroke', n: 'Stroke: remove the clot', to: 'Right middle cerebral artery', d: 'A clot blocks the right middle cerebral artery. Every minute counts: find the shortest way from the groin to the brain.', acc: 'groin', want: 'fa', head: 1, on: G1.concat(['Brachiocephalic trunk', 'Right common carotid artery', 'Internal carotid artery', 'Middle cerebral artery']), st: FEM.concat(['Aortic arch', 'Brachiocephalic trunk', 'Common carotid artery', 'Internal carotid artery', 'Inside the skull', 'Middle cerebral artery']), pg: 'thromb', lv: 3 },
    { id: 'aneurysm', way: 'aneu', n: 'Aneurysm: place the coils', to: 'Anterior communicating artery', d: 'A small bulge of the anterior communicating artery has bled. Steer the catheter to it from the right side.', acc: 'groin', want: 'fa', head: 1, on: G1.concat(['Brachiocephalic trunk', 'Right common carotid artery', 'Internal carotid artery', 'Anterior cerebral artery']), st: FEM.concat(['Aortic arch', 'Brachiocephalic trunk', 'Common carotid artery', 'Internal carotid artery', 'Inside the skull', 'Anterior communicating artery']), pg: 'aneu', lv: 3 },
    { id: 'aortic-valve', way: 'tavi', n: 'New aortic valve (TAVI)', to: 'Aortic valve', d: 'The aortic valve is narrowed. Bring the new valve to it without surgery on the open chest.', acc: 'groin', want: 'fa', on: G1.concat(['Ascending aorta', 'Aortic valve']), st: FEM.concat(['Aortic arch and ascending aorta', 'Aortic valve']), pg: 'tavi', lv: 2 },
    { id: 'atrial-fibrillation', way: 'abl', n: 'Atrial fibrillation: reach the left atrium', to: 'Left pulmonary vein', d: 'Come from the vein, cross the thin wall between the atria and reach a pulmonary vein.', acc: 'groin', want: 'fv', vein: 1, on: V1.concat(['Right atrium', 'Right atrium, towards the wall between the atria', 'Left atrium, through the wall', 'Left pulmonary vein']), st: FEV.concat(['Right atrium', 'Left atrium', 'Pulmonary veins']), pg: 'ablation', lv: 3 },
    { id: 'pacemaker', way: 'pace', n: 'Pacemaker: place the lead', to: 'Tip of the right ventricle', d: 'Guide the lead from the vein below the left collarbone to the tip of the right ventricle.', vein: 1, on: ['Left brachiocephalic vein', 'Superior vena cava', 'Superior vena cava, straight on', 'Right atrium, towards the tricuspid valve', 'Right ventricle, through the tricuspid valve', 'Tip of the right ventricle'], st: ['Pocket and subclavian vein', 'Left brachiocephalic vein', 'Superior vena cava', 'Right atrium', 'Right ventricle'], pg: 'pacer', lv: 2 },
    { id: 'mitral-clip', way: 'clip', g: 'heart', n: 'Leaking mitral valve: place the clip', to: 'Mitral valve', d: 'The mitral valve leaks. Bring the clip from the groin vein through the wall between the atria to the valve.', acc: 'groin', want: 'fv', vein: 1, on: V1.concat(['Right atrium', 'Left atrium, through the wall', 'Mitral valve']), st: FEV.concat(['Right atrium', 'Left atrium', 'Mitral valve']), pg: 'teer', lv: 3 },
    { id: 'heart-failure-lead', way: 'crt', g: 'heart', n: 'Heart failure: lead for the left ventricle', to: 'Vein on the side of the left ventricle', d: 'Both ventricles no longer beat together. Guide a pacing lead through the vein of the heart to the left ventricle.', vein: 1, on: ['Left brachiocephalic vein', 'Superior vena cava', 'Superior vena cava, straight on', 'Coronary sinus', 'Posterior vein of the left ventricle'], st: ['Pocket and subclavian vein', 'Left brachiocephalic vein', 'Superior vena cava', 'Right atrium and coronary sinus', 'Posterior vein of the left ventricle'], pg: 'pacer', lv: 3 },
    { id: 'basilar-stroke', way: 'basilar', g: 'brain', n: 'Stroke at the back of the brain', to: 'Basilar artery', d: 'A clot blocks the basilar artery, which supplies the brainstem. This time the way leads through the vertebral artery.', acc: 'groin', want: 'fa', head: 1, on: G1.concat(['Left subclavian artery', 'Left vertebral artery', 'Left vertebral artery, straight on', 'Basilar artery']), st: FEM.concat(['Aortic arch', 'Left subclavian artery', 'Left vertebral artery', 'Basilar artery']), pg: 'thromb', lv: 3 },
    { id: 'meningeal-artery', way: 'mma', g: 'brain', n: 'Bleeding under the dura: close its artery', to: 'Middle meningeal artery', d: 'An old bleed between the brain and the skull keeps coming back. Its covering is fed by the middle meningeal artery. Go there.', acc: 'groin', want: 'fa', on: G1.concat(['Aortic arch, straight on', 'Brachiocephalic trunk', 'Right common carotid artery', 'External carotid artery', 'External carotid artery, straight on', 'Maxillary artery', 'Middle meningeal artery']), st: FEM.concat(['Aortic arch', 'Brachiocephalic trunk', 'Common carotid artery', 'External carotid and maxillary artery', 'Middle meningeal artery']), src: [39565988, 40493076], lv: 3 },
    { id: 'petrosal-sinus', way: 'petrosal', g: 'brain', n: 'Pituitary: blood from the petrosal sinus', to: 'Inferior petrosal sinus', d: 'Does the hormone ACTH come from the pituitary gland? Take blood from the vein that drains it.', acc: 'groin', want: 'fv', vein: 1, on: V1.concat(['Right atrium', 'Superior vena cava, through the right atrium', 'Superior vena cava, straight on', 'Right internal jugular vein', 'Inferior petrosal sinus']), st: FEV.concat(['Right atrium and superior vena cava', 'Internal jugular vein', 'Inferior petrosal sinus']), pg: 'pit', lv: 3 },
    { id: 'aortic-stent', way: 'evar', g: 'vessel', n: 'Aneurysm of the aorta: stent graft', to: 'Abdominal aorta at the renal arteries', d: 'The abdominal aorta is too wide and could burst. Bring the wire for the stent graft past the renal arteries.', acc: 'groin', want: 'fa', on: ['Common iliac artery', 'Abdominal aorta', 'Abdominal aorta, straight on'], st: ['Femoral and external iliac artery', 'Common iliac artery', 'Abdominal aorta'], pg: 'evar', lv: 1 },
    { id: 'leg-artery', way: 'leg', g: 'vessel', n: 'Narrow leg artery: over to the other side', to: 'Left popliteal artery', d: 'The left leg gets too little blood. Come from the right groin, cross the fork of the aorta and go down to the left knee.', acc: 'groin', want: 'fa', on: ['Common iliac artery', 'Left common iliac artery', 'Left external iliac artery', 'Left femoral artery'], st: ['Femoral and external iliac artery', 'Common iliac artery', 'Left common iliac artery', 'Left external iliac artery', 'Left femoral and popliteal artery'], pg: 'leg', lv: 2 },
    { id: 'liver-tumour', way: 'tace', g: 'vessel', n: 'Liver tumour: treat it through its artery', to: 'Right hepatic artery', d: 'A liver tumour lives mostly on blood from the hepatic artery. Bring the catheter to the right branch of this artery.', acc: 'groin', want: 'fa', on: ['Common iliac artery', 'Abdominal aorta', 'Abdominal aorta, straight on', 'Coeliac trunk', 'Common hepatic artery', 'Proper hepatic artery', 'Right hepatic artery'], st: ['Femoral and external iliac artery', 'Common iliac artery', 'Abdominal aorta', 'Coeliac trunk and common hepatic artery', 'Right hepatic artery'], src: [28480062, 34801630], lv: 3 },
    { id: 'bleeding-ulcer', way: 'gda', g: 'vessel', n: 'Bleeding ulcer: close the artery', to: 'Gastroduodenal artery', d: 'An ulcer of the duodenum keeps bleeding although the endoscope was used. Find the artery behind it.', acc: 'groin', want: 'fa', on: ['Common iliac artery', 'Abdominal aorta', 'Abdominal aorta, straight on', 'Coeliac trunk', 'Common hepatic artery', 'Gastroduodenal artery'], st: ['Femoral and external iliac artery', 'Common iliac artery', 'Abdominal aorta', 'Coeliac trunk and common hepatic artery', 'Gastroduodenal artery'], src: [42127996], lv: 3 },
    { id: 'liver-shunt', way: 'tips', g: 'vessel', n: 'Liver cirrhosis: new way through the liver (TIPS)', to: 'Portal vein', d: 'Blood is dammed up in front of a scarred liver. Connect a hepatic vein with the portal vein, coming from the neck.', acc: 'neck', want: 'ijv', vein: 1, on: ['Right brachiocephalic vein', 'Superior vena cava', 'Inferior vena cava, through the right atrium', 'Right hepatic vein', 'Through the liver to the right branch of the portal vein', 'Portal vein'], st: ['Internal jugular vein', 'Brachiocephalic vein', 'Superior vena cava', 'Right atrium', 'Inferior vena cava', 'Right hepatic vein', 'Through the liver tissue', 'Portal vein'], src: [33088154, 35120736], lv: 3 },
    { id: 'vena-cava-filter', way: 'filter', g: 'vessel', n: 'Clot in the leg: filter in the vena cava', to: 'Inferior vena cava below the renal veins', d: 'A clot in the leg could travel to the lung, and blood thinners are not possible. Place a filter from the neck.', acc: 'neck', want: 'ijv', vein: 1, on: ['Right brachiocephalic vein', 'Superior vena cava', 'Inferior vena cava, through the right atrium', 'Inferior vena cava, straight on', 'Inferior vena cava, below the renal veins'], st: ['Internal jugular vein', 'Brachiocephalic vein', 'Superior vena cava', 'Right atrium', 'Inferior vena cava'], src: [32919823], lv: 2 },
    { id: 'adrenal-vein', way: 'adrenal', g: 'vessel', n: 'High blood pressure: blood from the adrenal vein', to: 'Left suprarenal vein', d: 'Which adrenal gland makes too much aldosterone? Take blood from the vein of the left gland.', acc: 'groin', want: 'fv', vein: 1, on: ['Common iliac vein', 'Inferior vena cava', 'Left renal vein', 'Left renal vein, straight on', 'Left suprarenal vein'], st: ['Femoral and external iliac vein', 'Common iliac vein', 'Inferior vena cava', 'Left renal vein', 'Left suprarenal vein'], pg: 'adr', lv: 3 },
    { id: 'central-line', way: 'cvc', g: 'vessel', n: 'Central venous catheter', to: 'Lower part of the superior vena cava', d: 'Strong drugs need a large vein. Place the catheter from the right side of the neck; its tip must stop before the heart.', acc: 'neck', want: 'ijv', vein: 1, on: ['Right brachiocephalic vein', 'Superior vena cava'], st: ['Internal jugular vein', 'Brachiocephalic vein', 'Superior vena cava'], pg: 'cvc', lv: 1 },
    { id: 'windpipe-tube', way: 'ett', g: 'scope', tube: 1, sc: 'airway', n: 'Breathing tube', to: 'Middle of the windpipe', d: 'The patient cannot breathe alone. Bring the tube through the mouth between the vocal cords into the windpipe.', on: ['Larynx, between the vocal cords'], st: ['Mouth', 'Throat', 'Larynx and windpipe'], pg: 'ett', lv: 1 },
    { id: 'lung-scope', way: 'bron', g: 'scope', tube: 1, sc: 'chest', n: 'Look into the lung', to: 'Right lower lobe', d: 'The scan shows a shadow in the right lower lobe. Steer the endoscope through the nose and the branches of the airways.', on: ['Larynx, between the vocal cords', 'Right main bronchus', 'Bronchus to the middle and lower lobe', 'Right lower lobe bronchus'], st: ['Nose and throat', 'Larynx and windpipe', 'Right main bronchus', 'Bronchus to the middle and lower lobe', 'Right lower lobe bronchus'], pg: 'bron', lv: 2 },
    { id: 'stomach-tube', way: 'ng', g: 'scope', tube: 1, sc: 'gut', n: 'Stomach tube', to: 'Stomach', d: 'The patient cannot swallow safely. Bring the tube through the nose into the stomach, not into the windpipe.', on: ['Oesophagus'], st: ['Nose and throat', 'Oesophagus', 'Stomach'], pg: 'ng', lv: 1 },
    { id: 'gastroscopy', way: 'ogd', g: 'scope', tube: 1, sc: 'gut', n: 'Look into the stomach', to: 'Duodenum', d: 'Upper belly pain and black stool: inspect the oesophagus, the stomach and the first part of the bowel.', on: ['Oesophagus', 'Body of the stomach'], st: ['Mouth and throat', 'Oesophagus', 'Body of the stomach', 'Outlet of the stomach', 'Duodenum'], pg: 'ogd', lv: 1 },
    { id: 'bile-duct', way: 'ercp', g: 'scope', tube: 1, sc: 'bile', n: 'Stone in the bile duct (ERCP)', to: 'Bile duct', d: 'A gallstone is stuck and the skin has turned yellow. Go through the stomach to the papilla and into the right duct.', on: ['Oesophagus', 'Body of the stomach', 'Bile duct, through the papilla'], st: ['Mouth and throat', 'Oesophagus', 'Stomach', 'Duodenum', 'Papilla', 'Bile duct'], pg: 'ercp', lv: 3 },
    { id: 'ureter-stone', way: 'ureter', g: 'scope', tube: 1, sc: 'urine', n: 'Kidney stone: up the ureter', to: 'Left renal pelvis', d: 'A stone on the left blocks the urine. Go through the urethra and the bladder into the correct ureter.', on: ['Left ureter'], st: ['Urethra', 'Bladder', 'Opening of the ureter', 'Left ureter', 'Left renal pelvis'], pg: 'stone', lv: 2 }
  ];
  M.forEach(function (m) { if (!m.g) m.g = /stroke|aneurysm/.test(m.id) ? 'brain' : 'heart'; });
  var GR = [['heart', 'Heart'], ['brain', 'Brain'], ['vessel', 'Vessels, liver and glands'], ['scope', 'Airways, stomach, bile and urine']];
  var LV = ['', 'Easy', 'Medium', 'Hard'];
  // find the point: tests whose marks have clear places
  var PT = [['ecg', 'chest'], ['aus', 'all'], ['ecg', 'limb'], ['lp', 'points'], ['trach', 'points'], ['cvc', 'cvcp'], ['drain', 'tri'], ['pericard', 'pericard'], ['appy', 'appy'], ['ablation', 'pv'], ['savr', 'valves'], ['aneu', 'sites'], ['bron', 'ebus'], ['chole', 'ports'], ['hernia', 'hern'], ['pet', 'pet']].filter(function (q) { var t = test(q[0]); return t && t.items && t.items[q[1]] && t.items[q[1]].length > 2; });
  function test(id) { return (A.dx.clin || []).filter(function (t) { return t.id === id; })[0]; }
  var S = { tab: 'cath', xr: false, m: null }, b3 = function () { return DX.v && DX.v.b; };
  function stars(n) { return '<span class="plst" role="img" aria-label="' + n + ' of 3 stars">' + [1, 2, 3].map(function (i) { return '<i class="' + (i <= n ? 'on' : '') + '">★</i>'; }).join('') + '</span>'; }
  function side(h) { $('plSide').innerHTML = h; }
  function ctl(h) { $('plCtl').innerHTML = h; }
  function clock(s) { return Math.floor(s / 60) + ':' + ('0' + Math.floor(s % 60)).slice(-2); }

  // ---------------------------------------------------------------- start screens
  function tabs() { [].forEach.call(document.querySelectorAll('[data-plt]'), function (x) { if (x.dataset.plt === S.tab) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); }); $('plHint').hidden = S.tab !== 'cath'; }
  function home() {
    full(false);
    document.querySelector('[data-view=play]').classList.remove('playing'); stop(); tabs(); ctl(''); $('plList').hidden = false; $('plStage').classList.add('idle'); var h = '';
    if (S.tab === 'cath') { h = '<div class="plopt" role="group" aria-label="How to play"><button type="button" class="chip" data-xr="0" aria-pressed="' + !S.xr + '">Vessels in view</button><button type="button" class="chip" data-xr="1" aria-pressed="' + S.xr + '">X-ray view: harder</button></div>' + GR.map(function (g) { return '<h3 class="plgr">' + g[1] + '</h3><div class="plgrid">' + M.filter(function (m) { return m.g === g[0]; }).map(function (m) { var k = best[m.id] || 0, x = best[m.id + '+x'] || 0; return '<a class="plcard" href="#/play/' + m.id + '"><b>' + m.n + '</b><small>' + m.d + '</small><span class="plft"><span class="mono">' + LV[m.lv] + '</span>' + stars(k) + (x ? '<span class="plx">X-ray</span>' + stars(x) : '') + '</span></a>'; }).join('') + '</div>'; }).join(''); }
    if (S.tab === 'points') h = '<div class="plgrid">' + PT.map(function (q) { var t = test(q[0]), v = (t.vars || []).filter(function (x) { return x.id === q[1]; })[0]; return '<a class="plcard" href="#/play/points/' + q[0] + '-' + q[1] + '"><b>' + esc(t.n) + '</b><small>' + (t.vars && t.vars.length > 1 && v ? esc(v.n) : '') + '</small><span class="plft">' + stars(best['p-' + q[0] + '-' + q[1]] || 0) + '</span></a>'; }).join('') + '</div>';
    if (S.tab === 'steps') h = '<div class="plgrid">' + ST.map(function (t) { return '<a class="plcard" href="#/play/steps/' + t.id + '"><b>' + esc(t.n) + '</b><span class="plft">' + stars(best['s-' + t.id] || 0) + '</span></a>'; }).join('') + '</div>';
    $('plList').innerHTML = h; [].forEach.call(document.querySelectorAll('[data-xr]'), function (x) { x.addEventListener('click', function () { S.xr = x.dataset.xr === '1'; home(); }); });
  }
  function stage(three) { document.querySelector('[data-view=play]').classList.add('playing'); $('plList').hidden = true; $('plStage').classList.remove('idle'); $('plStage').classList.toggle('flat', !three); }
  function stop() { hold(0); clearInterval(S.tick); cancelAnimationFrame(S.raf); S.m = null; S.pq = null; var b = b3(); if (b) { b.gameEnd(); b.setMarks(null); if (b.gameXray) b.gameXray(false); } $('plHud').innerHTML = $('plLook').innerHTML = ''; $('plStage').classList.remove('xray'); }

  // ---------------------------------------------------------------- the catheter game
  function start(m) {
    stop(); stage(true); S.m = m; S.way = []; S.wrong = []; S.t = 0; S.dye = 0; S.fb = null; S.L = null; S.end = S.done = false; S.miss = 0; S.ph = 0; S.Q = null; S.ask = 'q'; S.step = -1; S.k = -1; S.at = -1; S.xrm = S.xr && !m.tube;
    side('<div class="plhd"><a class="chip" href="#/play">All missions</a></div><h3>' + m.n + '</h3><p>' + m.d + '</p><p class="b3msg2">Loading…</p>'); ctl('');
    ready(function (b) { b.setEEG(null); b.playArc(null); b.setFocus({}); if (b.cut) b.setCut(false); DX.clOn = true; DX.clKey = null; b.opts.onGame = ev;
      Promise.all([b.gameStart(m.way, { vein: m.vein, head: m.head, acc: m.acc, tube: m.tube, sc: m.sc }), arena()]).then(function (r) { if (!r[0] || S.m !== m) return; S.tick = setInterval(hud, 1000); if (m.acc) b.gameAccess(true); else b.gameCentre(); look(); hud(); phase(0, way); if (m.pr) press(); }); });
  }
  // after the preparation: where to go in, then the way itself
  function way() {
    var m = S.m, b = b3(); S.ph = 1; S.fb = null; if (m.acc) { S.L = b.gameAccess().map(function (q) { return { id: q.id }; }); S.ask = 'acc'; } else { S.ask = null; b.gameGo(); if (S.xrm) { b.gameXray(true); $('plStage').classList.add('xray'); } }
    buttons(); draw(); hud(); if (!phone()) return; $('plStage').scrollIntoView({ block: 'start' });
  }
  function phone() { return document.documentElement.getAttribute('data-layout') === 'phone'; }

  // ---------------------------------------------------------------- decision steps: before, at the goal, complication, afterwards
  var AR = null, PH = ['Preparation', 'The way', 'At the goal', 'If something goes wrong', 'Afterwards'];
  function arena() { var L = document.documentElement.getAttribute('data-page-lang') || 'en'; return AR ? Promise.resolve(AR) : fetch('assets/data/arena' + (L === 'en' ? '' : '.' + L) + '.json?v=419').then(function (r) { return r.json(); }).then(function (d) { return (AR = d); }).catch(function () { return null; }); }
  function phs(m) { var a = AR && AR.m[m.id]; return [0, 1, 2, 3, 4].filter(function (i) { return i === 1 || a && a[i ? i - 1 : 0].length; }); }
  // one group of questions after the other; then: what follows
  function phase(i, then) {
    var a = AR && AR.m[S.m.id], L = a ? a[i ? i - 1 : 0] : [], n = 0; S.ph = i;
    (function next() { if (n >= L.length) { S.Q = null; S.ask = null; return then(); } var id = L[n++], q = AR.q[id], o = [0, 1, 2]; for (var k = 2; k > 0; k--) { var j = Math.floor(Math.random() * (k + 1)), t = o[k]; o[k] = o[j]; o[j] = t; } S.ask = 'q'; S.fb = null; S.L = null; S.Q = { id: id, q: q, o: o, no: [], ok: false, next: next, i: n, n: L.length }; ctl(''); draw(); top0(); })();
  }
  function top0() { var e = $('plSide'), h = e.querySelector('.plsit'); e.scrollTop = 0; if (h) { h.focus({ preventScroll: true }); if (phone() && !S.full) $('plStage').scrollIntoView({ block: 'start' }); } }
  function decide(k) {
    var Q = S.Q; if (!Q || Q.ok || Q.no.indexOf(k) >= 0) return; if (k) { Q.no.push(k); S.miss++; hud(); draw(); var y = document.querySelector('[data-qa]:not([disabled])'); if (y) y.focus({ preventScroll: true }); return; }
    Q.ok = true; if (S.ph === 2 && Q.i === Q.n) { var b = b3(), D = ACT[S.m.id]; Q.act = !!(D && b && b.gameAct && b.gameAct.apply(b, D)); } draw(); var x = $('plNx'); if (x) { x.focus({ preventScroll: true }); x.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }
  // what appears on the model after the right decision at the goal: kind, radius in mm, from and to (mm before the end of the way)
  var ACT = { 'coronary-wrist': ['stent', 1.7, 18, 0], 'coronary-groin': ['stent', 1.7, 18, 0], 'leg-artery': ['stent', 3.2, 60, 5], 'liver-shunt': ['stent', 4.2, 62, 6], 'aortic-valve': ['valve', 11, 20, 0], 'aortic-stent': ['stent', 8.5, 104, 25], stroke: ['clot', 1.3, 44], 'basilar-stroke': ['clot', 1.5, 44], aneurysm: ['coil', 2.6, 0], 'bleeding-ulcer': ['coil', 2, 0, 12], 'vena-cava-filter': ['filter', 9.5, 0, 34] };
  function src(L) { return L.map(function (x) { return '<a class="chip" href="https://pubmed.ncbi.nlm.nih.gov/' + x + '/" target="_blank" rel="noopener">Study in PubMed</a>'; }).join(' '); }
  function qhtml() {
    var Q = S.Q, h = '<p class="plsit" tabindex="-1">' + esc(Q.q.q) + '</p><div class="plops plqa">' + Q.o.map(function (k, j) { var no = Q.no.indexOf(k) >= 0, ok = Q.ok && !k; return '<button type="button" data-qa="' + k + '" class="' + (no ? 'no' : ok ? 'yes' : '') + '"' + (no || Q.ok ? ' disabled' : '') + '><i aria-hidden="true">' + (no ? '✕' : ok ? '✓' : 'ABC'[j]) + '</i><span>' + esc(Q.q.o[k]) + '</span></button>'; }).join('') + '</div>';
    if (Q.ok) h += '<div class="plfb ok" role="status"><b>Right.</b><p>' + esc(Q.q.e) + '</p>' + (Q.act ? '<p class="plsm">The device on the model is simplified.</p>' : '') + '<p class="plsrc">' + src(Q.q.s) + '</p></div><p><button type="button" class="plnx" id="plNx">Continue</button></p>';
    else if (Q.no.length) h += '<div class="plfb bad" role="status"><b>Not the best choice.</b> <span>Think again and choose another answer.</span></div>';
    return h;
  }
  function bar() { var L = phs(S.m); return '<ol class="plph" aria-label="Steps of the mission">' + L.map(function (i) { return '<li class="' + (S.done || i < S.ph ? 'done' : i === S.ph ? 'now' : '') + '"' + (i === S.ph && !S.done ? ' aria-current="step"' : '') + '>' + PH[i] + '</li>'; }).join('') + '</ol>'; }
  function review() { var a = AR && AR.m[S.m.id]; if (!a) return ''; return '<details class="plrev"><summary>Read all decisions again</summary>' + [].concat.apply([], a).map(function (k) { var q = AR.q[k]; return '<div><p>' + esc(q.q) + '</p><b>' + esc(q.o[0]) + '</b><p>' + esc(q.e) + '</p></div>'; }).join('') + '</details>'; }
  function finish() {
    var m = S.m, n = S.wrong.length + S.miss, k = n === 0 ? 3 : n <= 3 ? 2 : 1, id = m.id + (S.xrm ? '+x' : ''); S.done = true; S.ph = 5; S.fb = null; S.k3 = k; if (!(best[id] >= k)) { best[id] = k; save(); } draw(); var e = document.querySelector('.plwin'); $('plSide').scrollTop = 0; if (e) e.focus({ preventScroll: true });
  }
  function ready(f) { var n = 0; (function w() { var b = b3(); if (b && b.meshes && b.meshes.length && b.gameStart) return f(b); if (n++ < 400) setTimeout(w, 150); })(); }
  function hud() { var m = S.m; if (!m) return; if (!S.end && !S.ask) S.t += 1; $('plHud').innerHTML = '<span><small>Time</small><b class="notranslate">' + clock(S.t) + '</b></span><span><small>Mistakes</small><b>' + (S.wrong.length + S.miss) + '</b></span>' + (S.xrm ? '<span><small>Dye given</small><b>' + S.dye + '</b></span>' : ''); }
  function look() {   // buttons on the picture: turn, zoom, back to the wire, layers, full screen
    var B = function (k, t, l, p) { return '<button type="button" data-lk="' + k + '"' + (l ? ' aria-label="' + l + '" title="' + l + '"' : '') + (p == null ? '' : ' aria-pressed="' + p + '"') + '>' + t + '</button>'; }, b = b3(), E = b && b.game4; if (!E) return;
    $('plLook').innerHTML = '<div role="group" aria-label="Turn the model">' + B('front', 'Front') + B('right', 'Right') + B('back', 'Behind') + B('left', 'Left') + '</div><div role="group" aria-label="Zoom">' + B('in', '<span aria-hidden="true">+</span>', 'Zoom in') + B('out', '<span aria-hidden="true">−</span>', 'Zoom out') + B('tip', 'To the wire') + '</div><div role="group" aria-label="Show">' + B('bones', 'Bones', '', E.lay.bones) + B('organs', 'Organs', '', E.lay.organs) + B('full', S.full ? 'Close' : 'Full screen', '', !!S.full) + '</div>';
    [].forEach.call(document.querySelectorAll('[data-lk]'), function (x) { x.addEventListener('click', function () { var k = x.dataset.lk, b = b3(); if (!b || !b.game4) return; if (k === 'in' || k === 'out') b.gameLook(0, 0, k === 'in' ? .75 : 1.33); else if (k === 'tip') b.gameCentre(); else if (k === 'bones' || k === 'organs') x.setAttribute('aria-pressed', b.gameLayer(k)); else if (k === 'full') { full(!S.full); var y = document.querySelector('[data-lk=full]'); if (y) y.focus({ preventScroll: true }); } else b.gameView(k); }); });
  }
  // full screen: model, controls and questions together (moved out of the page so that nothing lies above them)
  function full(on) {
    var e = $('plStage'); on = !!on; if (on === !!S.full) return; if (on) { S.full = [e.parentNode, e.nextSibling, scrollY]; document.body.appendChild(e); } else { S.full[0].insertBefore(e, S.full[1]); var y = S.full[2]; S.full = null; setTimeout(function () { window.scrollTo(0, y); }, 0); }
    e.classList.toggle('plfull', on); document.body.classList.toggle('nu-fs', on); try { var d = document.documentElement; if (on && d.requestFullscreen && !document.fullscreenElement) d.requestFullscreen({ navigationUI: 'hide' }).catch(function () {}); else if (!on && document.fullscreenElement) document.exitFullscreen().catch(function () {}); } catch (_) {}
    look(); setTimeout(function () { var b = b3(); if (b) { b.resize(); if (S.m && !S.end) b.gameCentre(); } }, 90);
  }
  function buttons() {
    var acc = S.ask === 'acc'; ctl('<div class="plpad" role="group" aria-label="Move the catheter"><button type="button" data-tn="-1" aria-label="Turn the tip to the previous way"><span aria-hidden="true">↺</span><small>Turn</small></button><button type="button" data-mv="-1"' + (acc ? ' hidden' : '') + '><span aria-hidden="true">▼</span><small>Pull back</small></button><button type="button" class="go" data-mv="1"><span aria-hidden="true">▲</span><small>' + (acc ? 'Puncture here' : 'Push (hold)') + '</small></button><button type="button" data-tn="1" aria-label="Turn the tip to the next way"><span aria-hidden="true">↻</span><small>Turn</small></button>' + (S.xrm && !acc ? '<button type="button" class="dye" id="plDye"><span aria-hidden="true">●</span><small>Give dye</small></button>' : '') + '</div><p class="plkeys">Keyboard: left and right arrow turn the tip, up pushes, down pulls back. With Shift, the arrow keys turn the model; + and − zoom.</p><p class="plkeys pltouch"' + (acc ? '' : ' data-run') + '>Drag the model to turn it, pinch or scroll to zoom, move it with two fingers or the right mouse button.</p>');
    [].forEach.call(document.querySelectorAll('[data-tn]'), function (x) { x.addEventListener('click', function () { turn(+x.dataset.tn); }); });
    [].forEach.call(document.querySelectorAll('[data-mv]'), function (x) { var d = +x.dataset.mv; x.addEventListener('pointerdown', function (e) { e.preventDefault(); if (x.setPointerCapture) try { x.setPointerCapture(e.pointerId); } catch (_) {} press1(d); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { x.addEventListener(n, function () { hold(0); }); }); x.addEventListener('contextmenu', function (e) { e.preventDefault(); }); x.addEventListener('click', function (e) { if (e.detail === 0) nudge(d); }); });
    var y = $('plDye'); if (y) y.addEventListener('click', dye);
  }
  function dye() { var b = b3(); if (!b || !S.m || S.end || S.ask) return; S.dye++; b.gameDye(); hud(); }
  function press1(d) { if (S.ask === 'q') return; if (S.ask === 'acc') { if (d > 0) answer(); return; } hold(d); }
  function nudge(d) { var a = S.ask === 'acc'; press1(d); clearTimeout(S.nt); if (!a) S.nt = setTimeout(function () { hold(0); }, 900); }   // a key press or a screen reader click: a short push
  function hold(d) { var b = b3(); if (b && b.game4) b.gameMove(d); }
  function turn(d) { var b = b3(); if (b && b.game4 && b.game4.opt) { b.gameTurn(d); mark(); } }
  function mark() { var b = b3(), i = b && b.game4 ? b.game4.sel : -1; [].forEach.call(document.querySelectorAll('[data-op]'), function (x) { x.setAttribute('aria-pressed', +x.dataset.op === i); }); }
  function answer() { var b = b3(), E = b.game4, q = S.L[E.sel]; if (q.id === S.m.want) { S.ask = null; S.fb = null; S.L = null; b.gameGo(); if (S.xrm) { b.gameXray(true); $('plStage').classList.add('xray'); } buttons(); draw(); }
    else { S.wrong.push(q.id); q.tried = true; E.opt[E.sel].tried = true; b.gameOpts(E.opt); S.fb = [0, q.id]; draw(); hud(); } }
  function ev(e) {
    var m = S.m; if (!m) return; if (e.t === 'step') { S.step = e.i; if (S.way.indexOf(e.i) < 0) S.way.push(e.i); draw(); }
    if (e.t === 'fork') { S.L = e.L; S.k = e.k; if (S.fb && S.fb[0] === 0) S.fb = null; draw(); }
    if (e.t === 'right') { S.L = null; S.at = e.k; S.fb = [1, m.on[e.k]]; draw(); }
    if (e.t === 'wrong') { S.L = null; S.wrong.push(e.id); S.fb = [0, e.id]; draw(); hud(); }
    if (e.t === 'goal') { S.end = true; S.L = null; clearInterval(S.tick); S.fb = null; hold(0); if (b3()) { b3().gameXray(false); $('plStage').classList.remove('xray'); } ctl(''); phase(2, function () { phase(3, function () { phase(4, finish); }); }); }
  }
  function nm(id) { return id === 'on' ? S.m.on[S.k] : W[id][0]; }
  function draw() {
    var m = S.m, h = '<div class="plhd"><a class="chip" href="#/play">All missions</a><button type="button" class="chip" id="plRe">Start again</button></div><h3>' + m.n + '</h3><p class="plgo"><small>Goal</small> <b>' + m.to + '</b></p>' + bar();
    if (S.ask === 'q' && S.Q) { side(h + qhtml() + prs(m)); wire(m); [].forEach.call(document.querySelectorAll('[data-qa]'), function (x) { x.addEventListener('click', function () { decide(+x.dataset.qa); }); }); var nx = $('plNx'); if (nx) nx.addEventListener('click', function () { S.Q.next(); }); return; }
    if (S.done) { var o = [].concat.apply([], GR.map(function (g) { return M.filter(function (y) { return y.g === g[0]; }); })), i = o.indexOf(m), nx = o[(i + 1) % o.length], u = S.wrong.filter(function (x, j) { return S.wrong.indexOf(x) === j; });
      h += '<div class="plwin" tabindex="-1">' + stars(S.k3) + '<b>Mission complete.</b><p>' + (S.miss ? 'Wrong answers: ' + S.miss : 'Every decision was right the first time.') + '</p><p>' + (S.wrong.length ? m.tube ? 'Look again at the parts you entered by mistake:' : 'Look again at the vessels you took by mistake:' : 'No wrong turn on the whole way.') + '</p>' + (u.length ? '<div class="slist">' + u.map(function (x) { return '<a class="chip" href="#/atlas/' + W[x][2] + '">' + W[x][0] + '</a>'; }).join('') + '</div>' : '') + '<p><a class="chip on" href="#/play/' + nx.id + '">Next mission</a> ' + (m.pg ? '<a class="chip" href="#/diagnostics/' + m.pg + '">About this procedure</a>' : src(m.src)) + '</p>' + review() + '</div>'; }
    else if (S.L) { var acc = S.ask === 'acc'; h += '<p class="plq"><b>' + (acc ? 'Where do you go in?' : 'Which way now?') + '</b> <span>' + (S.xrm && !acc ? 'Give dye to see the vessels, then choose a letter.' : m.tube ? 'Choose a letter, then push.' : 'Choose a vessel, then push.') + '</span></p><div class="plops">' + S.L.map(function (q, j) { return '<button type="button" data-op="' + j + '" class="' + (q.tried ? 'no' : '') + '"><i style="background:' + (q.tried ? '#94a3b8' : ['#0ea5e9', '#f59e0b', '#a855f7', '#22c55e', '#ef4444'][j]) + '">' + 'ABCDE'[j] + '</i><span>' + (S.xrm && !acc && !q.tried ? 'Way ' + 'ABCDE'[j] : nm(q.id)) + '</span></button>'; }).join('') + '</div>'; }
    else if (!S.fb || S.fb[0]) h += '<p class="plq">' + (m.tube ? 'Hold “Push” to move the tube forward.' : 'Hold “Push” to move the wire forward.') + '</p>';
    if (S.fb && !S.end) h += S.fb[0] ? '<div class="plfb ok"><b>Right.</b> <span>' + S.fb[1] + '</span></div>' : '<div class="plfb bad"><b>' + (m.tube ? 'Wrong way:' : 'Wrong vessel:') + '</b> <b>' + W[S.fb[1]][0] + '</b><p>' + W[S.fb[1]][1] + '</p>' + (S.ask === 'acc' ? '' : '<p><b>Pull back to the fork and turn the tip.</b></p>') + '</div>';
    h += prs(m);
    h += '<ol class="plway">' + m.st.map(function (x, i) { return '<li class="' + (S.end || i < S.step ? 'done' : i === S.step ? 'now' : '') + '"' + (i === S.step && !S.end ? ' aria-current="step"' : '') + '>' + (S.end || i <= S.step || !S.xrm ? x : '…') + '</li>'; }).join('') + '</ol>';
    side(h); wire(m); [].forEach.call(document.querySelectorAll('[data-op]'), function (x) { x.addEventListener('click', function () { var b = b3(); if (b && b.game4) { b.gameSel(+x.dataset.op); mark(); } }); }); mark();
  }
  function wire(m) { var r = $('plRe'); if (r) r.addEventListener('click', function () { start(m); }); }
  function prs(m) { return m.pr && (S.ph === 1 && S.ask !== 'acc' || S.ph === 2) ? '<div class="plpr"><small>Pressure at the tip (simulated curve)</small><canvas id="plPr" role="img" aria-label="Pressure at the tip (simulated curve)"></canvas><p id="plPt"></p></div>' : ''; }
  // pressure at the tip of the catheter: typical shapes in mmHg
  function press() {
    var g = function (a, c, w) { var q = (a - c) / w; return Math.exp(-q * q); }, t0 = performance.now(), wave = { ra: function (t) { return 4 + 2.4 * g(t, .1, .06) + 1.8 * g(t, .5, .08) - 1.2 * g(t, .32, .06); }, rv: function (t) { return 4 + 21 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (t - .16) / .38)))), .6) + 1.5 * g(t, .1, .05); }, pa: function (t) { return 9 + 15 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (t - .2) / .42)))), .8) + 3.2 * g(t, .64, .06) + 3 * (t < .2 ? 0 : Math.exp(-(t - .2) * 3)); }, we: function (t) { return 8 + 2 * g(t, .26, .07) + 2.6 * g(t, .68, .09) - 1 * g(t, .46, .07); } };
    var TX = { ra: 'Low and flat with two small waves: the pressure of a large vein and the right atrium.', rv: 'A steep peak, and between the beats the pressure falls back almost to zero: right ventricle.', pa: 'The peak stays the same, but the lowest pressure is higher, because the pulmonary valve has closed.', we: 'Wedge position: the catheter blocks a small branch and shows the pressure of the left atrium.' };
    (function f() { if (!S.m || !S.m.pr) return; S.raf = requestAnimationFrame(f); var c = $('plPr'); if (!c) return; var W1 = c.clientWidth, H = 110, r = Math.min(2, window.devicePixelRatio || 1); if (!W1) return; if (c.width !== Math.round(W1 * r)) { c.width = Math.round(W1 * r); c.height = H * r; } var x = c.getContext('2d'), cs = getComputedStyle(document.documentElement), y = function (p) { return H - 14 - p / 32 * (H - 22); }; x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, W1, H); x.font = '600 11px system-ui,sans-serif';
      [0, 10, 20, 30].forEach(function (q) { x.strokeStyle = cs.getPropertyValue('--line'); x.beginPath(); x.moveTo(26, y(q)); x.lineTo(W1, y(q)); x.stroke(); x.fillStyle = cs.getPropertyValue('--muted'); x.fillText(q, 4, y(q) + 4); }); x.fillText('mmHg', W1 - 34, 11);
      var bad = !S.L && S.fb && S.fb[0] === 0 && S.fb[1], o = S.at >= 0 ? S.m.on.slice(0, S.at + 1).join() : '', k = S.end ? 'we' : bad === 'rva' ? 'rv' : /Pulmonary trunk/.test(o) ? 'pa' : /Right ventricle/.test(o) ? 'rv' : 'ra', s = N.RM ? 0 : (performance.now() - t0) / 1000; x.strokeStyle = '#d98a00'; x.lineWidth = 2; x.beginPath(); for (var i = 0; i <= W1 - 26; i++) { var t = ((s + i / 95) / .85) % 1, v = y(wave[k](t)); if (i) x.lineTo(26 + i, v); else x.moveTo(26, v); } x.stroke(); var p = $('plPt'); if (p.dataset.k !== k) { p.dataset.k = k; p.textContent = TX[k]; } })();
  }

  // ---------------------------------------------------------------- find the point
  function points(tid, vid) {
    var t = test(tid), v = (t.vars || []).filter(function (x) { return x.id === vid; })[0] || { id: 'all', opt: {} }, I = t.items[vid]; stop(); stage(true); side('<p class="b3msg2">Loading…</p>');
    var Q = S.pq = { t: t, v: v, I: I, id: tid + '-' + vid, q: I.slice().sort(function () { return Math.random() - .5; }).slice(0, 6), i: 0, bad: 0, got: {}, miss: {} }; ctl('');
    ready(function (b) { b.setEEG(null); b.playArc(null); b.setFocus({}); if (b.cut) b.setCut(false); DX.clOn = true; DX.clKey = null; b.setClinic(t.kind, v.opt).then(function () { if (S.pq !== Q) return; Q.ok = true; pmarks(); pdraw(); }); });
  }
  function pmarks() { var Q = S.pq, b = b3(), t = Q.t, P = t.mk ? b.clin.mk[Q.v.opt.mk || t.mk] : t.id === 'ecg' ? b.clin.ecg : b.clin.aus; b.setMarks(Q.I.map(function (x) { var g = Q.got[x.id]; return { id: x.id, p: P[x.id], t: g ? x.t : '?', c: g ? '#15803d' : Q.miss[x.id] ? '#94a3b8' : '#1d4ed8', fg: '#fff' }; }), null, { cvcp: 34, pet: 36 }[Q.v.id] || t.ms || (Q.v.id === 'limb' ? 66 : 17), !!t.mk); }
  function pdraw(fb) {
    var Q = S.pq, done = Q.i >= Q.q.length, h = '<div class="plhd"><a class="chip" href="#/play/points">All rounds</a></div><h3>' + esc(Q.t.n) + '</h3>';
    if (done) { var k = Q.bad === 0 ? 3 : Q.bad <= 2 ? 2 : 1, id = 'p-' + Q.id; if (!(best[id] >= k)) { best[id] = k; save(); } h += '<div class="plwin">' + stars(k) + '<b>Round finished.</b><p><a class="chip on" href="#/play/points">Next round</a> <a class="chip" href="#/diagnostics/' + Q.t.id + '">About this procedure</a></p></div>'; Q.I.forEach(function (x) { Q.got[x.id] = 1; }); pmarks(); }
    else h += '<p class="plgo"><small>' + (Q.i + 1) + ' / ' + Q.q.length + '</small></p><p class="plask"><small>Tap on the model:</small><b>' + esc(Q.q[Q.i].n) + '</b></p>';
    side(h + (fb || ''));
  }
  function ppick(id) { var Q = S.pq; if (!Q || !Q.ok || Q.i >= Q.q.length || Q.got[id]) return; var q = Q.q[Q.i], x = Q.I.filter(function (y) { return y.id === id; })[0]; if (!x) return; if (id === q.id) { Q.got[id] = 1; Q.miss = {}; Q.i++; pmarks(); pdraw('<div class="plfb ok"><b>Right.</b> <span>' + esc(q.n) + '</span><p>' + esc(q.d || '') + '</p></div>'); } else { Q.bad++; Q.miss[id] = 1; pmarks(); pdraw('<div class="plfb bad"><b>Not here. This is:</b> <span>' + esc(x.n) + '</span></div>'); } }

  // ---------------------------------------------------------------- steps in order
  var ST = (A.dx.clin || []).filter(function (t) { return t.do && t.do.length > 3; });
  function order(id) {
    var t = test(id); stop(); stage(false); ctl(''); var L = t.do.map(function (x, i) { return i; }), D = [], bad = 0, mix = L.slice(); do { mix.sort(function () { return Math.random() - .5; }); } while (mix.join() === L.join());
    (function dr(fb) { var fin = D.length === L.length, h = '<div class="plhd"><a class="chip" href="#/play/steps">All procedures</a></div><h3>' + esc(t.n) + '</h3>'; if (fin) { var k = bad === 0 ? 3 : bad <= 2 ? 2 : 1; if (!(best['s-' + id] >= k)) { best['s-' + id] = k; save(); } h += '<div class="plwin">' + stars(k) + '<b>All steps are in order.</b><p><a class="chip on" href="#/play/steps">Next procedure</a> <a class="chip" href="#/diagnostics/' + id + '">About this procedure</a></p></div>'; } else h += '<p class="plq"><b>What comes next?</b> <span>Tap the steps in the right order.</span></p>';
      h += (fb || '') + '<ol class="plord">' + D.map(function (i) { return '<li><b>' + esc(t.do[i][0]) + '</b><small>' + N.dxC(t.do[i][1]).replace(/<a [^>]*data-cite[^]*?<\/a>/g, '') + '</small></li>'; }).join('') + '</ol>' + (fin ? '' : '<div class="plops">' + mix.filter(function (i) { return D.indexOf(i) < 0; }).map(function (i) { return '<button type="button" data-so="' + i + '"><span>' + esc(t.do[i][0]) + '</span></button>'; }).join('') + '</div>');
      side(h); [].forEach.call(document.querySelectorAll('[data-so]'), function (x) { x.addEventListener('click', function () { var i = +x.dataset.so; if (i === D.length) { D.push(i); dr(); } else { bad++; dr('<div class="plfb bad"><b>Not yet.</b> <span>Another step comes first.</span></div>'); } }); }); })();
  }

  // ---------------------------------------------------------------- page
  function go(h) { S.tab = h[1] === 'points' ? 'points' : h[1] === 'steps' ? 'steps' : 'cath'; tabs(); var m = M.filter(function (x) { return x.id === h[1]; })[0]; if (m) return start(m); if (h[1] === 'points' && h[2] && PT.some(function (q) { return q.join('-') === h[2]; })) return points.apply(null, h[2].split('-')); if (h[1] === 'steps' && h[2] && ST.some(function (t) { return t.id === h[2]; })) return order(h[2]); home(); }
  window.NUplay = { decide: decide, go: go, leave: function () { full(false); stop(); }, full: full, pick: ppick, M: M, W: W, S: S };
  var host = $('dxBrain'), dn = null; host.addEventListener('pointerdown', function (e) { dn = [e.clientX, e.clientY]; }); host.addEventListener('pointerup', function (e) { if (!dn || !DX.play || !S.m || S.end) return; if (Math.abs(e.clientX - dn[0]) + Math.abs(e.clientY - dn[1]) > 8) return; var r = host.getBoundingClientRect(), b = b3(), i = b && b.game4 ? b.gameHit(e.clientX - r.left, e.clientY - r.top) : -1; if (i >= 0) { b.gameSel(i); mark(); } });
  var K = { ArrowLeft: 0, ArrowRight: 0, ArrowUp: 1, ArrowDown: -1 };
  document.addEventListener('keydown', function (e) { if (!DX.play || !S.m || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|SELECT|TEXTAREA)$/.test((e.target || {}).tagName)) return; if (e.key === 'Escape' && S.full) return full(false); var b = b3(), z = e.key === '+' || e.key === '=' ? .85 : e.key === '-' || e.key === '_' ? 1.18 : 0; if (b && b.game4 && (z || e.shiftKey && e.key in K)) { e.preventDefault(); if (z) b.gameLook(0, 0, z); else b.gameLook(e.key === 'ArrowLeft' ? -.14 : e.key === 'ArrowRight' ? .14 : 0, e.key === 'ArrowUp' ? -.12 : e.key === 'ArrowDown' ? .12 : 0); return; } if (!(e.key in K) || S.end || S.ask === 'q') return; e.preventDefault(); if (e.key === 'ArrowLeft') turn(-1); else if (e.key === 'ArrowRight') turn(1); else if (!e.repeat) press1(K[e.key]); });
  document.addEventListener('keyup', function (e) { if (DX.play && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) hold(0); });
  window.addEventListener('blur', function () { hold(0); });
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && S.full) full(false); });
})();

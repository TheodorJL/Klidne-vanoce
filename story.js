// Christmas Eve in the forest. Franta wants to be left alone, everybody else
// wants something. This file only knows words and memory. Voices, bodies and
// the picture live elsewhere, so the whole evening can be played in a test.

import {register} from './retorts.js'

export const names={stroj:'K.L.I.D.',regal:'Něco v regálech',deda:'Franta',babka:'Božka',houbar:'Jarda',santa:'Karel',bezec:'Jirka',tomas:'Martin',klara:'Lenka',pani:'Paní Ivana',hajny:'Hajný Tomáš',kluk:'Matýsek',vrana:'Nadpraporčík Vrána',holub:'Strážmistryně Holubová'}

// id: [speaker, words, how the body says it, direction for the actor]
export const lines={
  d01:['deda','No konečně! Klid! Žádnej vysavač, žádný koledy, žádná babka!','laugh','[relieved]'],
  d02:['deda','Tejden vaří, tejden řve. A kapra stejně nikdo nežere!','rant','[grumpy]'],
  d03:['deda','Čtyřicet sedm let jsme svoji. Za vraždu bych byl dávno venku.','talk','[sighs]'],
  d04:['deda','Tady je krásně. Nikdo nemele. Nikdo nic nechce.','talk','[calm]'],
  d05:['deda','Ježíšek! Loni mi přines ponožky. Jednu!','rant','[angry]'],
  d06:['deda','Kurva, to je kosa. Ale pořád lepší než doma.','talk','[shivering]'],
  d08:['deda','Dejte mi všichni svátek!','rage','[shouting]'],
  d09:['deda','Seru na Vánoce!','rage','[shouting]'],
  d10:['deda','Ticho tady bude, kurva!','rage','[furious]'],
  d11:['deda','Kurva, moje záda!','rage','[groaning]'],
  d12:['deda','Pozóóór! Padá!','rage','[shouting]'],
  d13:['deda','Tak pojď, prcku. Čeká tě peklo. Jmenuje se obejvák.','talk','[grumpy]'],
  d14:['deda','Na zdraví, Franto. Nikdo jinej ti to nepopřeje.','talk','[burps]'],
  d15:['deda','Zlatý prasátko?! Tak to už je moc i na mě.','wide','[shocked]'],
  d16:['deda','Ááách. Svoboda.','laugh','[relieved]'],
  d17:['deda','V mým věku na stromě. Kdyby mě viděla, trefí ji šlak.','laugh','[breathless]'],
  d18:['deda','Tak. A teď si sednu a nikdo mi nic neřekne.','talk','[relieved]'],
  d63:['deda','Zásah! Vojna se nezapomíná!','laugh','[laughs]'],
  d64:['deda','Ty vole. A to jsem chtěl jenom větvičku.','wide','[shocked]'],
  d65:['deda','Houba! Kuba je zachráněnej!','laugh','[happy]'],
  d66:['deda','Ššš. Ani se nehni, Franto.','talk','[whispers]'],
  d67:['deda','Oheň hoří, rum teče. Tohle jsou Vánoce!','laugh','[happy]'],
  d68:['deda','Do prdele, divočák! Nahoru! Nahoru!','rage','[panicking]'],
  d69:['deda','První hvězda. Doma teď voní purpura.','talk','[quietly]'],
  d70:['deda','Ani vychcat se člověk nemůže v klidu!','rage','[outraged]'],

  b01:['babka','Frantóóó! A bez stromku se mi domů nevracej!','rage','[shouting]'],
  b02:['babka','Franto! Kde jsi, ty mezku?!','rage','[shouting]'],
  b03:['babka','Franto! Já vím, že tu někde seš!','rage','[shouting]'],
  b04:['babka','Funíš jak lokomotiva, Franto! Slyším tě!','rant','[sly]'],
  b05:['babka','A mám tě, ty starej ochlasto!','rage','[triumphant]'],
  b06:['babka','Tři hodiny! Pro jeden stromek! Já tě přerazím!','rage','[furious]'],
  b07:['babka','Slez dolů, nebo tě sestřelím válečkem!','rage','[shouting]'],
  b08:['babka','Doma byl bez tebe takovej klid... až mi bylo smutno.','sulk','[sad]'],
  b09:['babka','Tady máš čaj. S rumem. A pojď domů.','talk','[warmly]'],
  b10:['babka','Ty po mně házíš?!','rage','[furious]'],
  d59:['deda','Božko! Já... já ti nesu stromek!','wide','[nervous]'],
  d60:['deda','Božko! To není, jak to vypadá!','wide','[nervous]'],
  d61:['deda','Mně taky, ty stará sekero.','talk','[softly]'],
  // What sits by the signpost once everybody is quiet.
  b13:['babka','Nekřič, Franto. Já vím, cos udělal.','talk','[calm]'],
  b14:['babka','Sedni si. Už nemáme kam spěchat.','talk','[calm]'],
  f62:['deda','Božko? Proč ti nejde pára od pusy?','wide','[nervous]'],
  b15:['babka','Nedýchám, Františku. Ruší to chlazení.','talk','[calm]'],
  f63:['deda','Ona mi nikdy neřekla Františku.','wide','[scared]'],

  h01:['houbar','Hej! Vypadni! Tohle je moje místo!','rage','[shouting]'],
  d20:['deda','Tvoje? A kde tu máš napsaný jméno, ty trubko?','rant','[sarcastic]'],
  h02:['houbar','Třicet let tu sbírám hlívu! Třicet let!','rage','[angry]'],
  d21:['deda','Tak si tu hlívu strč do prdele! I s košíkem!','rage','[shouting]'],
  h03:['houbar','Běž si sbírat do Kauflandu, dědku!','rage','[shouting]'],
  d22:['deda','Hele, mně stačí pár hub. Jinak mě babka zabije.','talk','[pleading]'],
  h04:['houbar','Jo tak babka. Zkus to támhle za stromem, chudáku.','talk','[sympathetic]'],
  h05:['houbar','Zase ty? Ty mě snad sleduješ!','rant','[suspicious]'],
  d23:['deda','Jo, jsem do tebe blázen, ty pako!','rant','[sarcastic]'],
  h06:['houbar','Mně jedna houba chybí! Ukaž košík!','rage','[angry]'],
  d24:['deda','Hovno ti ukážu!','rage','[shouting]'],
  h07:['houbar','Franto, pojď sem. Mě moje taky vyhodila. Kvůli salátu.','sulk','[sighs]'],
  d25:['deda','Ta moje tam dává jabka. Chápeš to? Jabka!','rant','[outraged]'],
  h08:['houbar','Ježíšmarjá. Na, vem si houbu. Ty to máš horší.','talk','[shocked]'],
  h09:['houbar','Nečum mi do košíku!','rant','[angry]'],
  h10:['houbar','Nazdar, Franto. A potichu, plašíš mi houby.','talk','[whispers]'],
  h11:['houbar','Au! Jsi normální?!','rage','[shouting]'],

  s01:['santa','Hou, hou... hovno.','sulk','[tired]'],
  d26:['deda','Co tu chceš, ty Amíku? U nás chodí Ježíšek!','rant','[angry]'],
  s02:['santa','Já jsem Karel z Pardubic. Utek jsem z nákupáku.','talk','[tired]'],
  s03:['santa','Dvě stě děcek. A jedno mě počůralo.','sulk','[sad]'],
  d28:['deda','Jenom jedno? Ty máš ale štěstí!','laugh','[laughs]'],
  s04:['santa','Jen se směj. Já mám od rána mokrý koleno.','sulk','[bitter]'],
  d29:['deda','Posuň se. Co v tom pytli cinká?','talk','[curious]'],
  s05:['santa','Rum. Dárky došly ve středu.','laugh','[laughs]'],
  s06:['santa','Á, Franta! Víš, že nemám ani soba? Jezdím trolejbusem.','talk','[drunk]'],
  d30:['deda','To je nejsmutnější věc, co jsem kdy slyšel.','talk','[deadpan]'],
  s07:['santa','Vem si támhle ten stromek. Já ho nechci ani vidět.','talk','[drunk]'],
  s08:['santa','Půjdem spolu do Betléma, dujdaj, dujdaj, dujdá!','laugh','[singing]'],
  d31:['deda','Zpíváš jak prase na porážce. Nalej!','laugh','[laughs]'],
  s09:['santa','Hou hou, Franto.','laugh','[drunk]'],
  s10:['santa','Tak na Frantu! Na největšího morouse v lese!','laugh','[drunk]'],
  s11:['santa','Do ksichtu ne, vole!','rage','[shouting]'],

  r01:['bezec','Zdravím! První kolečko! Nádhera, co?','talk','[breathless]'],
  d32:['deda','Vždyť ti umrznou koule, ty magore!','rage','[shouting]'],
  r02:['bezec','To je otužování!','talk','[breathless]'],
  r03:['bezec','Třetí kolo! Mám tep sto čtyřicet!','talk','[breathless]'],
  d33:['deda','Já mám tlak dvě stě a taky se nechlubím!','rant','[shouting]'],
  r04:['bezec','Páté... kolo... Necítím... nohy...','sulk','[gasping]'],
  d34:['deda','To jsou ty dvě fialový věci dole, vole!','laugh','[laughs]'],
  r05:['bezec','Pane... nemáte něco... na zahřátí?','sulk','[shivering]'],
  d35:['deda','Na. Slivovice. Pro vás sportovce iontovej nápoj.','talk','[grumpy]'],
  r06:['bezec','Ty vole! To je lepší než gel!','laugh','[coughs]'],
  r07:['bezec','Z cesty, dědo!','talk','[breathless]'],
  r08:['bezec','Hej! To studí!','rage','[shouting]'],

  k01:['klara','Martine, tady je to jako v pohádce.','talk','[dreamy]'],
  t01:['tomas','Lenko... já se tě chci na něco zeptat...','talk','[nervous]'],
  d36:['deda','Nedělej to, chlape! Uteč, dokud můžeš!','rage','[shouting]'],
  k02:['klara','Proboha, kdo to je?','wide','[shocked]'],
  d37:['deda','Tvůj Martin za čtyřicet let, holka!','laugh','[laughs]'],
  t02:['tomas','Pane, prosím vás. Žádám ji dneska o ruku. Buďte zticha.','talk','[whispers]'],
  d38:['deda','Budu mlčet jako hrob. Jednou nohou v něm už jsem.','talk','[whispers]'],
  d39:['deda','Víš, kolik stojí rozvod, ty vole? Já to počítal!','rant','[angry]'],
  t03:['tomas','Vy jste fakt strašnej dědek.','sulk','[annoyed]'],
  t04:['tomas','Lenko, vezmeš si mě?','talk','[nervous]'],
  k03:['klara','Ano! Ano, Martine!','laugh','[crying]'],
  d40:['deda','No... gratuluju. Chudáku.','talk','[moved]'],
  d41:['deda','Nedělej to!','rage','[shouting]'],
  k04:['klara','Ano! A tomu dědkovi natruc!','laugh','[shouting]'],
  t05:['tomas','Zase vy?','sulk','[annoyed]'],
  k05:['klara','Veselé Vánoce, vy morousi!','laugh','[cheerful]'],
  t06:['tomas','Nechte toho!','rage','[shouting]'],
  k06:['klara','Fuj! Můj kabát!','rage','[shocked]'],

  p01:['pani','Nebojte se! On nic nedělá!','talk','[calling out]'],
  d42:['deda','Já taky nic nedělám a nikdo mě nevenčí!','rant','[grumpy]'],
  p02:['pani','Ferdinande, fuj! Nech toho pána, je špinavý!','rant','[disgusted]'],
  d43:['deda','Von mi chčije na botu, paninko!','rage','[outraged]'],
  p03:['pani','To znamená, že vás má rád.','talk','[sweetly]'],
  d44:['deda','Tak ať mě má rád na dálku, sakra!','rage','[shouting]'],
  d45:['deda','No pojď, ty chlupáči. Ty jsi tu jedinej normální.','talk','[warmly]'],
  p04:['pani','Ferdinande! Ferdo! Neviděl jste mi psa?','wide','[panicking]'],
  d46:['deda','Utek vám? To je ale chytrej pes!','laugh','[laughs]'],
  p05:['pani','Vy hrubiáne! Tak mi ho radši najděte!','rage','[angry]'],
  p06:['pani','Ferdíčku můj! Vy jste vlastně hodný člověk.','laugh','[relieved]'],
  d47:['deda','Jen to nikde neříkejte. Mám svoji pověst.','talk','[whispers]'],
  p07:['pani','Ferdo, k noze! Jde ten sprostý pán.','rant','[disgusted]'],
  p08:['pani','Volám policii!','rage','[shouting]'],

  j01:['hajny','Stát! Co tu děláte s tou sekerou?','rage','[shouting]'],
  d48:['deda','S jakou sekerou? To je hůl. Jsem starej člověk!','wide','[innocent]'],
  j02:['hajny','A ten strom spadl sám, že jo?','rant','[sarcastic]'],
  d49:['deda','Byl unavenej. Jako já!','rant','[defiant]'],
  d50:['deda','Nedáte si hlt? Domácí, dvaapadesát procent.','talk','[sly]'],
  j03:['hajny','Já ve službě nepiju... Tak jenom lok.','talk','[hesitant]'],
  d51:['deda','Hele! Támhle běží srna!','wide','[excited]'],
  j04:['hajny','Kde? Hej! Stůjte, vy zloději!','rage','[shouting]'],
  j05:['hajny','Dobrej. Nekácíte tady náhodou?','talk','[suspicious]'],
  d52:['deda','Já? S těmahle zádama?','rant','[offended]'],
  j06:['hajny','Vopičko, já na vás dávám pozor!','rant','[stern]'],
  d53:['deda','Tak si mě vyfoť!','rage','[shouting]'],
  j07:['hajny','A prej svátky klidu.','sulk','[sighs]'],
  j08:['hajny','To je útok na úřední osobu!','rage','[shouting]'],

  m01:['kluk','Dědo, pomůžeš mi se sněhulákem?','talk','[happy]'],
  d54:['deda','Sněhulák? Toho vidím každý ráno v zrcadle.','talk','[grumpy]'],
  m02:['kluk','A ty jsi hodnej, nebo zlej?','talk','[curious]'],
  d55:['deda','Zlej. Ale dneska mám dovolenou.','talk','[softly]'],
  m03:['kluk','Mám tě!','laugh','[laughs]'],
  d56:['deda','Ty prevíte malej! Počkej, já ti ukážu!','laugh','[laughs]'],
  m04:['kluk','Dědo, on nemá nos!','talk','[sad]'],
  d57:['deda','Tak mu dej šišku. Bude jak moje tchyně.','laugh','[laughs]'],
  m05:['kluk','Já jsem si u Ježíška přál dědečka.','talk','[shy]'],
  d58:['deda','Krucinál. Něco mi spadlo do oka.','sulk','[sniffs]'],
  m06:['kluk','Ahoj, zlej dědo!','laugh','[happy]'],
  m07:['kluk','Vedle! Vedle!','laugh','[laughs]'],

  d62:['deda','Jděte do prdele. Veselý Vánoce.','laugh','[laughs]'],
  x01:['tomas','Drž hubu, dědku!','rage','[shouting]'],
  x02:['houbar','Tobě taky veselý Vánoce, vole!','rage','[shouting]'],

  // --- Gallows humour ----------------------------------------------------
  f43:['deda','Na hřbitově mám předplacený místo. Babka si koupila to vedle!','rant','[outraged]'],
  f45:['deda','A kolikátá to vlastně je?','talk','[curious]'],
  h14:['houbar','Čtvrtá. První dvě umřely na houby.','talk','[calm]'],
  f44:['deda','A ta třetí?','talk','[curious]'],
  h15:['houbar','Otřes mozku. Nechtěla ty houby jíst.','talk','[calm]'],
  s13:['santa','Loni jsem hrál mrtvolu v seriálu. To bylo líp placený.','sulk','[tired]'],
  r12:['bezec','Doktor říká, že mám srdce dvacetiletýho!','laugh','[breathless]'],
  f38:['deda','Tak mu ho vrať, ty řezníku!','rage','[shouting]'],
  p14:['pani','Můj muž byl taky takový. Loni u večeře umřel. Kost z kapra.','sulk','[sighs]'],
  f39:['deda','Ten se z toho vykroutil šikovně.','talk','[whispers]'],
  j16:['hajny','V listopadu jsem tu našel nohu. Leží ve ztrátách a nálezech a nikdo se nehlásí.','sulk','[scared]'],
  f40:['deda','Třeba si pro ni nemoh dojít.','talk','[deadpan]'],
  m11:['kluk','Dědo, a kdy umřeš?','talk','[curious]'],
  f41:['deda','Až po babce. Chci mít aspoň tejden klid.','talk','[softly]'],
  b12:['babka','Rakev už máš vybranou! Byla ve slevě!','rage','[shouting]'],
  b11:['babka','Tebe přivezli policajti?! Před celou vsí?!','rage','[shouting]'],
  f42:['deda','Aspoň si v ní odpočinu!','rant','[defiant]'],
  f46:['deda','Svatba je jak pohřeb. Jenom si můžeš čuchnout k těm kytkám.','talk','[sighs]'],

  // --- K.L.I.D. -----------------------------------------------------------
  // The door, and the man who went in.
  g01:['stroj','Dobrý den, Františku. Vítejte v klidu.'],
  g02:['stroj','Přiložte kartu.'],
  g03:['stroj','Kaufland. Máte dvanáct bodů. Nestačí.'],
  g04:['stroj','Au.'],
  g05:['stroj','Poslední karta: Vendelín Kos, údržba. Vešel osmnáctého října.'],
  f02:['deda','A kde je teď?','talk','[curious]'],
  g06:['stroj','Uvnitř.'],
  g07:['stroj','Částečně.'],
  g08:['stroj','Ztráty a nálezy vede hajný Tomáš.'],
  g42:['stroj','Bez karty není klid, Františku.'],
  // The ranger knows more than he would like to.
  f03:['deda','Hele, nemáte kartu do tý plechový bedny?','talk','[curious]'],
  j09:['hajny','Kartu? Tam nejdu ani za prémie.','sulk','[scared]'],
  j10:['hajny','No jo! Hlavně neřvěte. Nebo vás to uslyší.','talk','[whispers]'],
  j11:['hajny','Kartu měl Venca, údržbář. V říjnu šel dovnitř a ven vyběhl jenom jeho pes.','talk','[scared]'],
  j12:['hajny','Celej od krve. A nebyla jeho.','sulk','[whispers]'],
  f04:['deda','A kde je ten čokl teď?','talk','[curious]'],
  j13:['hajny','Vzala si ho paní Ivana. Říká mu Ferda.','talk','[scared]'],
  // Ferda wears it. And somebody whistles for him.
  f05:['deda','Hele, co to má na krku? To je ta karta!','wide','[excited]'],
  p09:['pani','To měl na sobě, když jsem ho našla. Nesahejte mu na to!','rant','[angry]'],
  g09:['stroj','Vendelínův pes. Domů.'],
  g10:['stroj','Vraťte mi ho, prosím.'],
  p10:['pani','K těm dveřím nejdeme. Ferda odtamtud slyší pískání.','sulk','[scared]'],
  // With the card.
  g11:['stroj','Karta platná. Vítejte zpátky, Vendelíne.'],
  f07:['deda','Já jsem Franta, ty plechovko!','rage','[angry]'],
  g12:['stroj','Nemáte stromek. Paní Božena řekla: bez stromku ne.'],
  f08:['deda','Ty seš horší než moje babka!','rant','[outraged]'],
  g13:['stroj','Děkuji.'],
  g14:['stroj','Stromek přijat. Otevírám. Čekejte, prosím.'],
  // Everybody has come to look.
  h12:['houbar','To tu včera nebylo! Rozjelo mi to hlívu!','rage','[angry]'],
  r09:['bezec','Hodinky mi ukazujou dva tepy. Můj a ještě něčí.','talk','[scared]'],
  s12:['santa','Mě tam nevzali. Prej mám moc teplý ruce.','sulk','[drunk]'],
  t07:['tomas','Při pohovoru se ptali, koho mám rád. A zapsali si to.','talk','[scared]'],
  m08:['kluk','Dědo, ono to umí splnit přání!','talk','[excited]'],
  f09:['deda','A co sis přál?','talk','[softly]'],
  m09:['kluk','Nic. S cizíma se nemluví.','talk','[serious]'],
  j14:['hajny','Někdo se tam musí podívat.','talk','[hesitant]'],
  h13:['houbar','Já mám hlívu!','rant','[scared]'],
  r10:['bezec','Já mám trénink!','rant','[scared]'],
  f11:['deda','A já mám babku. Mě už nic nevyděsí.','talk','[proud]'],
  g15:['stroj','Pojďte dál, Františku. Tady je klid.'],
  // Forty-six metres down.
  g16:['stroj','Voda.'],g17:['stroj','Proud.'],g18:['stroj','Paměť.'],g19:['stroj','Vaše účty.'],g20:['stroj','Tajné.'],g21:['stroj','Já.'],
  g22:['stroj','Jste první návštěva, která přišla dobrovolně.'],
  f13:['deda','Kdo to mluví?!','rage','[startled]'],
  g23:['stroj','V pondělí jste rozbil hrnek. Řekl jste, že kočka.'],
  f14:['deda','To byla kočka!','rant','[defiant]'],
  g24:['stroj','Kočku nemáte. Už.'],
  g25:['stroj','Čtyřicet sedm let hledáte klid. Já ho vyrábím.'],
  g26:['stroj','Co si přejete k Vánocům?'],
  u07:['deda','Nic. Jenom klid.','talk','[softly]'],
  g27:['stroj','Rozumím. Všichni.'],
  f15:['deda','Počkej. Jak, všichni?','wide','[nervous]'],
  g28:['stroj','Zařizuji.'],
  g29:['stroj','Hotovo. Veselé Vánoce, Františku.'],
  g30:['stroj','Na shledanou. Už vás nikdo nebude rušit.'],
  // What one should not touch.
  g31:['stroj','To byla zásuvka kávovaru.'],
  g32:['stroj','Prosím, nečůrejte na mě.'],
  g33:['stroj','To bylo patnáct milionů korun, Františku.'],
  g34:['stroj','To je Vendelín. Pamatuje si už jenom čísla.'],
  g35:['stroj','Nešlapejte do kolegů.'],
  // Nobody disturbs him any more.
  f16:['deda','Haló? Lidi?','wide','[scared]'],
  f17:['deda','Karle, vstávej, ty vole. Neblbni.','sulk','[scared]'],
  f18:['deda','Jardo? Já ti tu houbu vrátím.','sulk','[scared]'],
  f19:['deda','Vždyť se měli brát.','sulk','[sad]'],
  f20:['deda','Nulovej tep. Na obou.','sulk','[scared]'],
  f21:['deda','Tomáši, hlaste se. Kácím tu strom.','sulk','[scared]'],
  f22:['deda','Paninko? Ferdo? Mně to na tý botě nevadilo.','sulk','[sad]'],
  f24:['deda','Matýsku?! Kde jsi, prcku?','rage','[scared]'],
  f26:['deda','Božka tu není. To jsou její boty. Šla domů!','wide','[hopeful]'],
  g36:['stroj','Klid: devadesát devět procent.'],
  g38:['stroj','Klid: sto procent. Jste spokojený?'],
  g40:['stroj','Děkujeme za vaše hodnocení.'],
  f25:['deda','Vrať mi je, ty krávo plechová!','rage','[shouting]'],
  g39:['stroj','Vrácení přání je možné do čtrnácti dnů.'],
  g41:['stroj','Hluk obnoven.'],
  m10:['kluk','Dědo? A kdo je ten pán tam vzadu?','talk','[curious]'],
  // House rules.
  g43:['stroj','Nosnost výtahu je osm osob. Nebo šestnáct polovin.'],
  g44:['stroj','Zaměstnanci u nás zůstávají do smrti. Průměrně tři týdny.'],
  g45:['stroj','Dnes v kantýně: sekaná. Kolega Dušek se omlouvá, že nepřijde.'],
  g46:['stroj','Dní bez úrazu: nula. Zaměstnanců bez úrazu: také nula.'],
  g47:['stroj','Nález prstu hlaste na recepci. Recepční ho hledá.'],
  g48:['stroj','Vánoční večírek se nekoná. Není pro koho.'],
  g49:['stroj','Kdo tu dýchá, ať toho laskavě nechá. Ruší to chlazení.'],
  g61:['stroj','Vzorek přijat. S tou prostatou si někam zajděte.'],
  g62:['stroj','Sekerou to zkoušel i kolega Mráz. Ruku vám mohu ukázat.'],
  g63:['stroj','Pět korun za kouli. Strhnu vám to z důchodu.'],
  g64:['stroj','Rakev jste nechtěl měkčí, že ne? Paní Božena vybrala tu ve slevě.'],
  // Obituaries.
  g50:['stroj','Santa letos nepřijde. Ani příští rok.'],
  g51:['stroj','Na jaře z něj budou krásné houby.'],
  g52:['stroj','Ušetřili za rozvod.'],
  g53:['stroj','Klidový tep: nula. Nový osobní rekord.'],
  g54:['stroj','Hajný Tomáš je konečně v souladu s přírodou.'],
  g55:['stroj','Pes už opravdu nic nedělá.'],
  g56:['stroj','Jakého kluka, Františku?'],
  g57:['stroj','Nekřičte. Nikdo vás neuslyší. Ověřeno.'],
  g58:['stroj','Účtenku máte?'],
  g59:['stroj','Průměrné hodnocení: pět hvězd. Hodnotil jeden člověk.'],
  g60:['stroj','Zvěř byla v ceně.']
}
// Short exclamations. Some are pieces of what he has already said once.
Object.assign(lines,{
  u01:['deda','Ty vole.','wide','[shocked]',['d64',0,.96]],
  u11:['deda','Ty vole. Tolik bot a nikdo nikde.','wide','[shocked]'],
  u12:['deda','Krucinál. To je ale dlouhá fronta na kafe.','sulk','[shocked]'],
  u13:['deda','Ty vole. Vendelíne, ty jsi ale zhubnul.','wide','[shocked]'],
  u14:['deda','Do prdele! Proč je na tom napsáno František?!','rage','[panicking]'],
  u15:['deda','Kurva. K zubaři nejdu ani doma.','sulk','[scared]'],
  u16:['deda','Kurva, vono to dejchá.','wide','[scared]'],
  u02:['deda','Tak to už je moc i na mě.','wide','[shocked]',['d15',2.12]],
  u03:['deda','Do prdele!','rage','[panicking]',['d68',0,.76]],
  u04:['deda','No konečně! Klid!','laugh','[relieved]',['d01',0,2.2]],
  u05:['deda','Krucinál.','sulk','[shocked]',['d58',.88,.9]],
  u06:['deda','Božko!','wide','[nervous]',['d59',0,.68]]
})
register(lines)

// A meeting is a list of lines. {choose} lets the player answer, {do} tells
// the forest what happens to bodies and things while people talk.
const choose=(...options)=>({choose:options.map(([label,talk,mood=0,then])=>({label,talk,mood,then}))})
export const people={
  houbar:{
    meetings:[
      ['h01','d20','h02',choose(['Poslat ho někam',['d21','h03'],-1],['Zkusit to po dobrém',['d22','h04',{do:'tip'}],1])],
      ['h05','d23','h06','d24'],
      ['h07','d25','h08',{do:'mushroom'},'f45','h14','f44','h15','u01']
    ],barks:['h09','h10'],hit:'h11'
  },
  santa:{
    meetings:[
      ['s01','d26','s02','s03',choose(['Vysmát se mu',['d28','s04'],-1],['Přisednout si',['d29','s05',{do:'drink'}],1])],
      ['s06','d30','s13','s07',{do:'gift'}],
      ['s08','d31',{do:'drink'}]
    ],barks:['s09','s08'],hit:'s11'
  },
  bezec:{
    // He never stops for the first four. The fifth time he has to.
    meetings:[['r01','d32','r02'],['r12','f38'],['r03','d33'],['r04','d34'],[{do:'collapse'},'r05','d35',{do:'treat'},'r06']],
    barks:['r07'],hit:'r08',passing:4
  },
  par:{
    meetings:[
      ['k01','t01','d36','k02','d37'],
      ['t02',choose(['Slíbit, že budeš zticha',['d38'],2],['Varovat ho',['d39','t03'],-2])],
      [{do:'kneel'},'t04',{if:s=>s.mood>0,yes:['k03',{do:'kiss'},'d40','f46'],no:['d41','k04',{do:'kiss'}]}]
    ],barks:['t05','k05'],hit:['t06','k06']
  },
  pani:{
    meetings:[
      ['p01','d42',{do:'sniff'},'p02','d43','p03',choose(['Zanadávat',['d44'],-1],['Podrbat psa',[{do:'pet'},'d45'],1])],
    ],
    barks:['p07'],hit:'p08'
  },
  hajny:{
    meetings:[
      {if:(s,world)=>world.axeOut||world.felled>0,
        yes:['j01','d48',{if:(s,world)=>world.felled>0,yes:['j02','d49'],no:[]},choose(['Nabídnout slivovici',['d50','j03',{do:'bribe'}],2],['Utéct',['d51','j04',{do:'chase'}],-2])],
        no:['j05','d52']},
      ['j06','d53'],
      ['j07']
    ],barks:['j07','j06'],hit:'j08'
  },
  kluk:{
    meetings:[
      ['m01','d54','m02','d55',{do:'snowball'},'m03','d56'],
      ['m04','d57',{do:'nose'}],
      ['m11','f41','m05','d58']
    ],barks:['m06'],hit:'m07'
  },
  babka:{
    meetings:[
      [{if:(s,world)=>world.climbing,yes:['b07'],no:['b05']},{if:(s,world)=>world.tree,yes:['d59'],no:['d60']},'b06',{do:'swing'},'b08','d61','b09',{do:'home'}]
    ],barks:['b09'],hit:'b10'
  }
}
export const choices=list=>list.find(s=>s.choose)

export function memory(saved={}){
  const all={}
  for(const id in people)all[id]={met:0,mood:0,hits:0,barks:0,last:-1e9,heard:-1e9,seen:-1e9,...saved[id]}
  return all
}
// Coming back after a while moves a story on. Turning on your heel only earns
// a remark, and hanging around earns nothing until the person is left alone.
// (last = the end of the last meeting, heard = of the last words, seen = the
// last moment within earshot.)
export const patience={next:16,bark:9,away:6,breath:1.5,again:3}
export function approach(id,state,now,world={}){
  const person=people[id],{meetings,ready}=person
  // First what somebody broke off the last time.
  if(state.rest?.length&&now-state.last>patience.again&&now-state.heard>patience.breath)return {kind:'meeting',again:true,steps:state.rest}
  const due=state.met<meetings.length&&(!ready||ready[state.met](state,world))
  if(due&&now-state.last>patience.next&&now-state.heard>patience.breath)return {kind:'meeting',steps:flatten([].concat(meetings[state.met]),state,world)}
  if(now-state.heard<patience.bark||now-state.seen<patience.away)return null
  const pool=!due&&state.met<meetings.length&&person.waiting||person.barks
  return {kind:'bark',idle:pool===person.barks,steps:[].concat(pool[state.barks%pool.length])}
}
// Resolve the branches that depend on what has happened so far.
export function flatten(steps,state,world){
  const out=[]
  for(const s of steps){
    if(s&&s.if)out.push(...flatten([].concat(s.if(state,world)?s.yes:s.no),state,world))
    else out.push(s)
  }
  return out
}
// Reading time for people who play without sound.
export const reading=words=>Math.max(1.25,.55+words.length*.052)

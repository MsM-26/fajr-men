/* رجال الفجر — منطق التطبيق (لا سيرفر، لا قاعدة بيانات: كل شيء في localStorage) */
'use strict';

(function () {
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  const KEY = 'fajr.v1';
  const TIMES_KEY = 'fajr.times.v1';
  const LOCALES = { ar: 'ar-EG-u-nu-latn', en: 'en-GB', fr: 'fr-FR' };
  const VERSION = '1.1.0';

  const DEFAULTS = {
    onboarded: false, lang: 'ar', name: '', country: 'EG',
    city: 'القاهرة', cityQuery: 'Cairo', lat: null, lon: null,
    method: 5, theme: 'dark', sound: 'chime', alarmOn: false,
    streak: 0, lastShare: '', quoteShift: 0, lastFired: '',
  };

  const COUNTRY_CODES = ('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ '
    + 'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR '
    + 'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP '
    + 'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT '
    + 'MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW '
    + 'SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG '
    + 'UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW').split(' ');

  /* مدن شائعة: [اسم عربي, اسم لاتيني (للبحث في Aladhan)] */
  const CITIES = {
    EG: [['القاهرة', 'Cairo'], ['الجيزة', 'Giza'], ['الإسكندرية', 'Alexandria'], ['المنصورة', 'Mansoura'], ['طنطا', 'Tanta'], ['أسيوط', 'Asyut'], ['الأقصر', 'Luxor'], ['أسوان', 'Aswan'], ['بورسعيد', 'Port Said'], ['السويس', 'Suez'], ['الزقازيق', 'Zagazig'], ['دمياط', 'Damietta']],
    DZ: [['الجزائر', 'Algiers'], ['وهران', 'Oran'], ['قسنطينة', 'Constantine'], ['عنابة', 'Annaba'], ['سطيف', 'Setif'], ['باتنة', 'Batna'], ['بجاية', 'Bejaia'], ['تلمسان', 'Tlemcen'], ['ورقلة', 'Ouargla'], ['البليدة', 'Blida'], ['تيزي وزو', 'Tizi Ouzou'], ['بسكرة', 'Biskra']],
    SA: [['مكة المكرمة', 'Makkah'], ['المدينة المنورة', 'Madinah'], ['الرياض', 'Riyadh'], ['جدة', 'Jeddah'], ['الدمام', 'Dammam'], ['الطائف', 'Taif'], ['أبها', 'Abha'], ['تبوك', 'Tabuk'], ['بريدة', 'Buraidah']],
    AE: [['دبي', 'Dubai'], ['أبوظبي', 'Abu Dhabi'], ['الشارقة', 'Sharjah'], ['العين', 'Al Ain'], ['عجمان', 'Ajman'], ['رأس الخيمة', 'Ras Al Khaimah'], ['الفجيرة', 'Fujairah']],
    MA: [['الدار البيضاء', 'Casablanca'], ['الرباط', 'Rabat'], ['مراكش', 'Marrakesh'], ['فاس', 'Fes'], ['طنجة', 'Tangier'], ['أكادير', 'Agadir'], ['وجدة', 'Oujda'], ['مكناس', 'Meknes'], ['تطوان', 'Tetouan']],
    TN: [['تونس', 'Tunis'], ['صفاقس', 'Sfax'], ['سوسة', 'Sousse'], ['بنزرت', 'Bizerte'], ['القيروان', 'Kairouan'], ['قابس', 'Gabes'], ['المنستير', 'Monastir']],
    JO: [['عمّان', 'Amman'], ['الزرقاء', 'Zarqa'], ['إربد', 'Irbid'], ['العقبة', 'Aqaba'], ['السلط', 'Salt'], ['مادبا', 'Madaba']],
    KW: [['مدينة الكويت', 'Kuwait City'], ['حولي', 'Hawalli'], ['الفروانية', 'Farwaniya'], ['الجهراء', 'Jahra']],
    QA: [['الدوحة', 'Doha'], ['الوكرة', 'Al Wakrah'], ['الريان', 'Al Rayyan'], ['الخور', 'Al Khor']],
    BH: [['المنامة', 'Manama'], ['المحرق', 'Muharraq'], ['الرفاع', 'Riffa'], ['مدينة حمد', 'Hamad Town']],
    OM: [['مسقط', 'Muscat'], ['صلالة', 'Salalah'], ['صحار', 'Sohar'], ['نزوى', 'Nizwa'], ['صور', 'Sur']],
    LB: [['بيروت', 'Beirut'], ['طرابلس', 'Tripoli'], ['صيدا', 'Sidon'], ['صور', 'Tyre'], ['زحلة', 'Zahle']],
    IQ: [['بغداد', 'Baghdad'], ['البصرة', 'Basra'], ['الموصل', 'Mosul'], ['أربيل', 'Erbil'], ['النجف', 'Najaf'], ['كربلاء', 'Karbala'], ['السليمانية', 'Sulaymaniyah']],
    SY: [['دمشق', 'Damascus'], ['حلب', 'Aleppo'], ['حمص', 'Homs'], ['اللاذقية', 'Latakia'], ['حماة', 'Hama']],
    PS: [['غزة', 'Gaza'], ['رام الله', 'Ramallah'], ['نابلس', 'Nablus'], ['الخليل', 'Hebron'], ['بيت لحم', 'Bethlehem']],
    YE: [['صنعاء', 'Sanaa'], ['عدن', 'Aden'], ['تعز', 'Taiz'], ['الحديدة', 'Hodeidah']],
    SD: [['الخرطوم', 'Khartoum'], ['أم درمان', 'Omdurman'], ['بورتسودان', 'Port Sudan'], ['كسلا', 'Kassala']],
    LY: [['طرابلس', 'Tripoli'], ['بنغازي', 'Benghazi'], ['مصراتة', 'Misrata'], ['سبها', 'Sabha']],
    TR: [['إسطنبول', 'Istanbul'], ['أنقرة', 'Ankara'], ['إزمير', 'Izmir'], ['بورصة', 'Bursa'], ['قونية', 'Konya'], ['أنطاليا', 'Antalya']],
    FR: [['باريس', 'Paris'], ['مارسيليا', 'Marseille'], ['ليون', 'Lyon'], ['تولوز', 'Toulouse'], ['ليل', 'Lille'], ['نيس', 'Nice'], ['ستراسبورغ', 'Strasbourg']],
    DE: [['برلين', 'Berlin'], ['ميونخ', 'Munich'], ['هامبورغ', 'Hamburg'], ['فرانكفورت', 'Frankfurt'], ['كولونيا', 'Cologne'], ['شتوتغارت', 'Stuttgart']],
    GB: [['لندن', 'London'], ['مانشستر', 'Manchester'], ['برمنغهام', 'Birmingham'], ['ليدز', 'Leeds'], ['غلاسكو', 'Glasgow'], ['ليفربول', 'Liverpool']],
    BE: [['بروكسل', 'Brussels'], ['أنتويرب', 'Antwerp'], ['لييج', 'Liege'], ['شارلروا', 'Charleroi']],
    NL: [['أمستردام', 'Amsterdam'], ['روتردام', 'Rotterdam'], ['لاهاي', 'The Hague'], ['أوترخت', 'Utrecht'], ['آيندهوفن', 'Eindhoven']],
    SE: [['ستوكهولم', 'Stockholm'], ['غوتنبرغ', 'Gothenburg'], ['مالمو', 'Malmo']],
    ES: [['مدريد', 'Madrid'], ['برشلونة', 'Barcelona'], ['ملقة', 'Malaga'], ['فالنسيا', 'Valencia']],
    IT: [['روما', 'Rome'], ['ميلانو', 'Milan'], ['تورينو', 'Turin'], ['باليرمو', 'Palermo']],
    US: [['نيويورك', 'New York'], ['شيكاغو', 'Chicago'], ['ديترويت', 'Detroit'], ['هيوستن', 'Houston'], ['لوس أنجلوس', 'Los Angeles'], ['واشنطن', 'Washington'], ['دالاس', 'Dallas']],
    CA: [['تورونتو', 'Toronto'], ['مونتريال', 'Montreal'], ['أوتاوا', 'Ottawa'], ['كالغاري', 'Calgary'], ['فانكوفر', 'Vancouver']],
    MY: [['كوالالمبور', 'Kuala Lumpur'], ['بينانغ', 'Penang'], ['جوهور باهرو', 'Johor Bahru'], ['إيبوه', 'Ipoh']],
    ID: [['جاكرتا', 'Jakarta'], ['سورابايا', 'Surabaya'], ['باندونغ', 'Bandung'], ['ميدان', 'Medan'], ['يوغياكارتا', 'Yogyakarta']],
    PK: [['كراتشي', 'Karachi'], ['لاهور', 'Lahore'], ['إسلام آباد', 'Islamabad'], ['بيشاور', 'Peshawar'], ['كويتا', 'Quetta']],
    NG: [['لاغوس', 'Lagos'], ['كانو', 'Kano'], ['أبوجا', 'Abuja'], ['إبادان', 'Ibadan']],
    IN: [['مومباي', 'Mumbai'], ['دلهي', 'Delhi'], ['حيدر آباد', 'Hyderabad'], ['بنغالور', 'Bangalore'], ['كولكاتا', 'Kolkata']],
  };

  const METHOD_BY_COUNTRY = {
    EG: 5, DZ: 19, MA: 21, TN: 18, JO: 23, SA: 4, AE: 16, KW: 9, QA: 10, BH: 8, OM: 8,
    TR: 13, FR: 12, ID: 20, MY: 17, PK: 1, BD: 14, IN: 1, SG: 11, US: 2, CA: 2,
  };

  /* ------------------------------------------------------------- state */
  let S = load();

  function load() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { raw = null; }
    return Object.assign({}, DEFAULTS, raw || {});
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode */ }
  }

  function t(key, vars) {
    const pack = STRINGS[S.lang] || STRINGS.ar;
    let s = pack[key] != null ? pack[key] : (STRINGS.ar[key] != null ? STRINGS.ar[key] : key);
    if (vars) Object.keys(vars).forEach(function (k) { s = s.replace('{' + k + '}', vars[k]); });
    return s;
  }

  function countryName(code) {
    try { return new Intl.DisplayNames([S.lang], { type: 'region' }).of(code) || code; }
    catch (e) { return code; }
  }
  function countryNameEn(code) {
    try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || code; }
    catch (e) { return code; }
  }

  function detectLang() {
    const list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
    for (let i = 0; i < list.length; i++) {
      const k = String(list[i] || '').slice(0, 2).toLowerCase();
      if (k === 'ar' || k === 'fr' || k === 'en') return k;
    }
    return 'ar';
  }
  function detectCountry() {
    try {
      const loc = navigator.languages && navigator.languages[0] ? navigator.languages[0] : navigator.language;
      const region = new Intl.Locale(loc).region;
      if (region && COUNTRY_CODES.indexOf(region) !== -1) return region;
    } catch (e) { /* ignore */ }
    return 'EG';
  }

  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function isoDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function dayOfYear(d) {
    const start = new Date(d.getFullYear(), 0, 0);
    return Math.floor((d - start) / 86400000);
  }

  /* ---------------------------------------------------------- rendering */
  function applyTheme() {
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const resolved = S.theme === 'auto' ? (mq.matches ? 'light' : 'dark') : S.theme;
    document.documentElement.setAttribute('data-theme', resolved);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', resolved === 'light' ? '#F5F1E9' : '#070A14');
  }

  function applyLang() {
    document.documentElement.lang = S.lang;
    document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
    $$('[data-i18n]').forEach(function (el) { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-ph]').forEach(function (el) { el.setAttribute('placeholder', t(el.dataset.i18nPh)); });
    $$('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    $$('.lang-switch button').forEach(function (b) { b.classList.toggle('on', b.dataset.lang === S.lang); });
    $$('.seg [data-setlang]').forEach(function (b) { b.classList.toggle('on', b.dataset.setlang === S.lang); });
    $$('.seg [data-theme-opt]').forEach(function (b) { b.classList.toggle('on', b.dataset.themeOpt === S.theme); });
    document.title = t('appName');
  }

  function buildCountrySelect() {
    const codes = COUNTRY_CODES.slice().sort(function (a, b) { return countryName(a).localeCompare(countryName(b), S.lang); });
    ['#inCountry', '#setCountry'].forEach(function (sel) {
      const el = $(sel);
      if (!el) return;
      el.innerHTML = '';
      codes.forEach(function (c) {
        const o = document.createElement('option');
        o.value = c;
        o.textContent = countryName(c);
        el.appendChild(o);
      });
      el.value = S.country;
    });
  }

  function cityLabel(pair) { return S.lang === 'ar' ? pair[0] : pair[1]; }

  // اسم المدينة باللغة الحالية (من قاموس المدن لو موجود، وإلا النص اللي كتبه المستخدم)
  function cityDisplay() {
    const set = CITIES[S.country] || [];
    const q = String(S.cityQuery || '').trim().toLowerCase();
    if (q) {
      for (let i = 0; i < set.length; i++) {
        if (set[i][1].toLowerCase() === q) return cityLabel(set[i]);
      }
    }
    const label = String(S.city || '').trim().toLowerCase();
    for (let i = 0; i < set.length; i++) {
      if (set[i][0].toLowerCase() === label) return cityLabel(set[i]);
    }
    return S.city || S.cityQuery || '';
  }

  function buildCityList() {
    const list = $('#cityList');
    if (!list) return;
    list.innerHTML = '';
    const set = CITIES[S.country] || [];
    set.forEach(function (pair) {
      const o = document.createElement('option');
      o.value = cityLabel(pair);
      list.appendChild(o);
    });
  }

  function cityQueryFor(label) {
    const set = CITIES[S.country] || [];
    const needle = String(label || '').trim().toLowerCase();
    for (let i = 0; i < set.length; i++) {
      if (set[i][0].toLowerCase() === needle || set[i][1].toLowerCase() === needle) return set[i][1];
    }
    return String(label || '').trim();
  }

  function buildMethodSelect() {
    const el = $('#setMethod');
    if (!el) return;
    el.innerHTML = '';
    METHODS.forEach(function (m) {
      const o = document.createElement('option');
      o.value = String(m.id);
      o.textContent = m[S.lang] || m.en;
      el.appendChild(o);
    });
    el.value = String(S.method);
  }

  let adhanAvailable = false;
  let adhanChecked = false;
  let adhanAudio = null;

  function buildSoundSelect() {
    const el = $('#soundSelect');
    if (!el) return;
    const cur = S.sound;
    el.innerHTML = '';
    const opts = [['chime', 'soundChime'], ['bell', 'soundBell']];
    if (adhanAvailable) opts.push(['adhan', 'soundAdhan']);
    opts.push(['off', 'soundOff']);
    opts.forEach(function (p) {
      const o = document.createElement('option');
      o.value = p[0];
      o.textContent = t(p[1]);
      el.appendChild(o);
    });
    el.value = cur;
  }

  // أذان اختياري: لو حطيت assets/audio/adhan.mp3 هيظهر كخيار في الإعدادات
  function detectAdhan() {
    if (!/^https?:$/.test(location.protocol)) return;
    fetch('assets/audio/adhan.mp3', { method: 'HEAD' })
      .then(function (r) {
        const ct = r.headers.get('content-type') || '';
        if (r.ok && ct.indexOf('audio') === 0) {
          adhanAvailable = true;
          buildSoundSelect();
        }
      })
      .catch(function () { /* لا ملف أذان */ });
  }

  function syncForm() {
    if ($('#inName')) $('#inName').value = S.name || '';
    if ($('#inCity')) $('#inCity').value = cityDisplay();
    if ($('#inCountry')) $('#inCountry').value = S.country;
    if ($('#setName')) $('#setName').value = S.name || '';
    if ($('#setCity')) $('#setCity').value = cityDisplay();
    if ($('#setCountry')) $('#setCountry').value = S.country;
    if ($('#setMethod')) $('#setMethod').value = String(S.method);
  }

  function currentQuote() {
    const idx = (dayOfYear(new Date()) + (S.quoteShift || 0)) % QUOTES.length;
    return QUOTES[(idx + QUOTES.length) % QUOTES.length];
  }

  function hijriText(date) {
    const d = date || new Date();
    try {
      const parts = {};
      new Intl.DateTimeFormat(LOCALES[S.lang], {
        calendar: 'islamic-umalqura', day: 'numeric', month: 'long', year: 'numeric',
      }).formatToParts(d).forEach(function (p) { parts[p.type] = p.value; });
      return parts.day + ' ' + parts.month + ' ' + parts.year + ' ' + t('hijri');
    } catch (e) {
      return '';
    }
  }

  function cardData() {
    const q = currentQuote();
    const greg = new Intl.DateTimeFormat(LOCALES[S.lang], { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
    const meta = [cityDisplay() || countryName(S.country), greg, hijriText()].filter(Boolean).join(' · ');
    return {
      name: (S.name || t('appName')).trim(),
      meta: meta,
      quoteText: q[S.lang] || q.ar,
      quoteRef: q[S.lang + 'Ref'] || q.arRef,
      rtl: S.lang === 'ar',
    };
  }

  function redrawCard() {
    if (typeof Card === 'undefined') return;
    Card.draw(cardData());
  }

  function renderStreak() {
    const chip = $('#streakChip');
    if (!chip) return;
    if (S.streak > 0) {
      chip.hidden = false;
      $('#streakNum').textContent = S.streak;
    } else {
      chip.hidden = true;
    }
  }

  /* ------------------------------------------------------- prayer times */
  let times = { today: null, tomorrow: null, cached: false, error: false };

  function zonedToUtc(dateObj, hhmm, tz) {
    const bits = String(hhmm).split(':');
    const h = parseInt(bits[0], 10) || 0;
    const m = parseInt(bits[1], 10) || 0;
    const y = dateObj.getFullYear();
    const mo = dateObj.getMonth();
    const d = dateObj.getDate();
    const target = Date.UTC(y, mo, d, h, m, 0);
    let guess = target;
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hour12: false, year: 'numeric', month: '2-digit',
      day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    for (let i = 0; i < 3; i++) {
      const o = {};
      fmt.formatToParts(new Date(guess)).forEach(function (p) { o[p.type] = p.value; });
      const asUtc = Date.UTC(+o.year, +o.month - 1, +o.day, (+o.hour) % 24, +o.minute, +o.second);
      const off = asUtc - guess;
      const next = target - off;
      if (Math.abs(next - guess) < 1000) { guess = next; break; }
      guess = next;
    }
    return new Date(guess);
  }

  function fetchDay(dateObj) {
    const ds = pad(dateObj.getDate()) + '-' + pad(dateObj.getMonth() + 1) + '-' + dateObj.getFullYear();
    const method = S.method;
    let url;
    if (S.lat != null && S.lon != null) {
      url = 'https://api.aladhan.com/v1/timings/' + ds + '?latitude=' + S.lat + '&longitude=' + S.lon
        + '&method=' + method + '&school=0';
    } else {
      url = 'https://api.aladhan.com/v1/timingsByCity/' + ds
        + '?city=' + encodeURIComponent(S.cityQuery || S.city || '')
        + '&country=' + encodeURIComponent(countryNameEn(S.country))
        + '&method=' + method + '&school=0';
    }
    return fetch(url, { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || j.code !== 200 || !j.data || !j.data.timings) throw new Error('bad-response');
        const tm = j.data.timings;
        const tz = j.data.meta.timezone;
        const clean = function (v) { return String(v || '').split(' ')[0]; };
        return {
          dateKey: isoDate(dateObj),
          tz: tz,
          fajr: zonedToUtc(dateObj, clean(tm.Fajr), tz),
          sunrise: zonedToUtc(dateObj, clean(tm.Sunrise), tz),
        };
      });
  }

  function saveTimesCache() {
    try {
      localStorage.setItem(TIMES_KEY, JSON.stringify({
        at: Date.now(),
        today: times.today && { dateKey: times.today.dateKey, tz: times.today.tz, fajr: times.today.fajr.toISOString(), sunrise: times.today.sunrise.toISOString() },
        tomorrow: times.tomorrow && { dateKey: times.tomorrow.dateKey, tz: times.tomorrow.tz, fajr: times.tomorrow.fajr.toISOString(), sunrise: times.tomorrow.sunrise.toISOString() },
      }));
    } catch (e) { /* ignore */ }
  }

  function loadTimesCache() {
    try {
      const raw = JSON.parse(localStorage.getItem(TIMES_KEY) || 'null');
      if (!raw || !raw.today) return null;
      const fix = function (d) {
        return d ? { dateKey: d.dateKey, tz: d.tz, fajr: new Date(d.fajr), sunrise: new Date(d.sunrise) } : null;
      };
      return { today: fix(raw.today), tomorrow: fix(raw.tomorrow), cached: true, error: false };
    } catch (e) { return null; }
  }

  function refreshTimes(silent) {
    const now = new Date();
    const tomorrow = new Date(now.getTime() + 86400000);
    setTimesStatus(t('loading'));
    return Promise.all([fetchDay(now), fetchDay(tomorrow)])
      .then(function (res) {
        times = { today: res[0], tomorrow: res[1], cached: false, error: false };
        saveTimesCache();
        setTimesStatus('');
        renderTimes();
        if (!silent) toast(t('updated'));
      })
      .catch(function () {
        const cache = loadTimesCache();
        if (cache) {
          times = cache;
          times.error = true;
          setTimesStatus(t('timesCached'));
          renderTimes();
        } else {
          times = { today: null, tomorrow: null, cached: false, error: true };
          setTimesStatus(t('timesFail'), true);
          renderTimes();
        }
        if (!silent) toast(t('timesFail'));
      });
  }

  function setTimesStatus(msg, bad) {
    const el = $('#fajrMeta');
    if (!el) return;
    el.textContent = msg || '';
    el.style.color = bad ? 'var(--danger)' : '';
  }

  function nextFajr() {
    const now = Date.now();
    const list = [times.today, times.tomorrow];
    for (let i = 0; i < list.length; i++) {
      if (list[i] && list[i].fajr.getTime() > now) return list[i];
    }
    return times.tomorrow || times.today || null;
  }

  function fmtTime(date, tz) {
    if (!date) return '--:--';
    try {
      return new Intl.DateTimeFormat(LOCALES[S.lang], {
        hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz || undefined,
      }).format(date);
    } catch (e) {
      return pad(date.getHours()) + ':' + pad(date.getMinutes());
    }
  }

  function hms(ms) {
    if (ms < 0) ms = 0;
    const total = Math.floor(ms / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return pad(h) + ':' + pad(m) + ':' + pad(s);
  }

  function renderTimes() {
    const nf = nextFajr();
    const cityLine = [cityDisplay(), countryName(S.country)].filter(Boolean).join(' · ');
    if ($('#alarmCity')) $('#alarmCity').textContent = cityLine;
    if (!nf) {
      if ($('#fajrTime')) $('#fajrTime').textContent = '--:--';
      if ($('#homeNextFajr')) $('#homeNextFajr').textContent = t('noTimes');
      return;
    }
    if ($('#fajrTime')) $('#fajrTime').textContent = fmtTime(nf.fajr, nf.tz);
    if ($('#sunriseVal') && times.today) $('#sunriseVal').textContent = fmtTime(times.today.sunrise, times.today.tz);
    tick();
  }

  function tick() {
    const nf = nextFajr();
    if (!nf) return;
    const now = Date.now();
    const remaining = nf.fajr.getTime() - now;
    if ($('#countdown')) $('#countdown').textContent = hms(remaining);
    const ring = $('#ringProgress');
    if (ring) {
      const C = 2 * Math.PI * 96;
      const p = Math.max(0, Math.min(1, 1 - remaining / 86400000));
      ring.style.strokeDashoffset = String(C * (1 - p));
    }
    if ($('#homeNextFajr')) {
      $('#homeNextFajr').textContent = t('nextFajrIn', { time: hms(remaining) }) + ' · ' + fmtTime(nf.fajr, nf.tz);
    }
    if ($('#fajrMeta') && !times.error && !times.cached) {
      $('#fajrMeta').textContent = hijriText(new Date());
    }
    checkAlarm();
  }

  /* ------------------------------------------------------------- alarm */
  let actx = null;
  let soundTimer = null;

  function audioCtx() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!actx) actx = new Ctx();
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }

  function note(freq, delay, dur, type, gain) {
    const a = audioCtx();
    if (!a) return;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    const t0 = a.currentTime + delay;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(a.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  function playOnce(kind) {
    if (kind === 'off') return;
    if (kind === 'adhan') {
      if (!adhanAudio) {
        adhanAudio = new Audio('assets/audio/adhan.mp3');
        adhanAudio.loop = true;
      }
      adhanAudio.currentTime = 0;
      adhanAudio.play().catch(function () { /* autoplay blocked */ });
      return;
    }
    if (kind === 'bell') {
      [880, 1174.66, 880, 1174.66].forEach(function (f, i) { note(f, i * 0.42, 1.1, 'triangle', 0.16); });
    } else {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { note(f, i * 0.32, 1.7, 'sine', 0.16); });
      note(392, 0, 1.3, 'sine', 0.07);
    }
  }

  function startSound(kind, loop) {
    stopSound();
    if (kind === 'off') return;
    playOnce(kind);
    if (loop) soundTimer = setInterval(function () { playOnce(kind); }, 6800);
  }
  function stopSound() {
    if (soundTimer) { clearInterval(soundTimer); soundTimer = null; }
    if (adhanAudio && !adhanAudio.paused) { adhanAudio.pause(); adhanAudio.currentTime = 0; }
  }

  function fireAlarm(day) {
    S.lastFired = day.dateKey;
    save();
    const q = currentQuote();
    if ($('#alarmQuote')) $('#alarmQuote').textContent = q[S.lang] || q.ar;
    if ($('#alarmTimeLine')) $('#alarmTimeLine').textContent = t('fajrAt', { time: fmtTime(day.fajr, day.tz) });
    if ($('#alarmOverlay')) $('#alarmOverlay').hidden = false;
    startSound(S.sound, true);
    if (navigator.vibrate) navigator.vibrate([420, 180, 420, 180, 700]);
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(t('alarmNow'), {
          body: t('fajrAt', { time: fmtTime(day.fajr, day.tz) }),
          tag: 'fajr-alarm', icon: 'assets/icons/icon-192.png',
        });
      } catch (e) { /* some browsers block constructor notifications */ }
    }
  }

  function checkAlarm() {
    if (!S.alarmOn || !times.today) return;
    const fajr = times.today.fajr.getTime();
    const now = Date.now();
    const key = times.today.dateKey;
    if (now >= fajr && now - fajr < 15 * 60000 && S.lastFired !== key) {
      fireAlarm(times.today);
    }
  }

  function checkMissedAlarm() {
    if (!S.alarmOn || !times.today) return;
    const fajr = times.today.fajr.getTime();
    const now = Date.now();
    if (now - fajr > 20 * 60000 && now - fajr < 8 * 3600000 && S.lastFired !== times.today.dateKey) {
      S.lastFired = times.today.dateKey;
      save();
      toast(t('alarmMissed'));
    }
  }

  /* -------------------------------------------------------- geolocation */
  function reverseGeocode(lat, lon) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctl ? setTimeout(function () { ctl.abort(); }, 6000) : null;
    return fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + lat
      + '&longitude=' + lon + '&localityLanguage=en', ctl ? { signal: ctl.signal } : {})
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (timer) clearTimeout(timer);
        return { city: j.city || j.locality || j.principalSubdivision || '', countryCode: j.countryCode || '' };
      })
      .catch(function () { if (timer) clearTimeout(timer); return null; });
  }

  function geolocate(hintEl) {
    if (!navigator.geolocation) {
      hintEl.hidden = false;
      hintEl.className = 'hint bad';
      hintEl.textContent = t('geoUnsupported');
      return;
    }
    hintEl.hidden = false;
    hintEl.className = 'hint';
    hintEl.textContent = t('geoLocating');
    navigator.geolocation.getCurrentPosition(function (pos) {
      S.lat = Math.round(pos.coords.latitude * 100000) / 100000;
      S.lon = Math.round(pos.coords.longitude * 100000) / 100000;
      reverseGeocode(S.lat, S.lon).then(function (place) {
        if (place && place.countryCode && COUNTRY_CODES.indexOf(place.countryCode) !== -1) {
          S.country = place.countryCode;
          if (METHOD_BY_COUNTRY[S.country]) S.method = METHOD_BY_COUNTRY[S.country];
        }
        if (place && place.city) { S.city = place.city; S.cityQuery = place.city; }
        save();
        buildCountrySelect();
        buildCityList();
        buildMethodSelect();
        syncForm();
        hintEl.className = 'hint ok';
        hintEl.textContent = t('geoOk', { place: [S.city, countryName(S.country)].filter(Boolean).join(', ') });
        refreshTimes(true);
      });
    }, function () {
      hintEl.className = 'hint bad';
      hintEl.textContent = t('geoFail');
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
  }

  /* -------------------------------------------------------------- toast */
  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    if (!el || !msg) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3200);
  }

  /* ------------------------------------------------------------- photos */
  function loadPhotoFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) return;
    const reader = new FileReader();
    reader.onload = function () {
      const img = new Image();
      img.onload = function () {
        Card.setPhoto(img);
        $('#previewEmpty').classList.add('hide');
        $('#zoomRow').hidden = false;
        $('#btnClear').hidden = false;
        $('#zoom').value = '100';
      };
      img.onerror = function () { toast(t('shareFail')); };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function markShared() {
    const today = isoDate(new Date());
    if (S.lastShare !== today) {
      const yest = isoDate(new Date(Date.now() - 86400000));
      S.streak = S.lastShare === yest ? (S.streak || 0) + 1 : 1;
      S.lastShare = today;
      save();
      renderStreak();
    }
  }

  function downloadBlob(blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fajr-' + isoDate(new Date()) + '.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function shareCard() {
    Card.toBlob().then(function (blob) {
      if (!blob) { toast(t('shareFail')); return; }
      const file = new File([blob], 'fajr-' + isoDate(new Date()) + '.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: t('appName'), text: t('shareText') })
          .then(function () { markShared(); })
          .catch(function (err) {
            if (err && err.name === 'AbortError') return;
            downloadBlob(blob);
            markShared();
            toast(t('shareFail'));
          });
      } else {
        downloadBlob(blob);
        markShared();
        toast(t('saved'));
      }
    });
  }

  /* ------------------------------------------------------- معرض الحملة */
  function cardToJpeg(maxSide, quality) {
    return Card.toBlob().then(function (png) {
      return new Promise(function (resolve) {
        if (!png) { resolve(null); return; }
        const img = new Image();
        img.onload = function () {
          const sc = Math.min(1, (maxSide || 1600) / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * sc);
          c.height = Math.round(img.height * sc);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          c.toBlob(resolve, 'image/jpeg', quality || 0.88);
        };
        img.onerror = function () { resolve(null); };
        img.src = URL.createObjectURL(png);
      });
    });
  }

  let uploading = false;

  function setUploadBusy(on) {
    ['#btnUpload', '#galUpload'].forEach(function (sel) {
      const b = $(sel);
      if (!b) return;
      b.disabled = on;
      const label = b.querySelector('span[data-i18n]');
      if (label) label.textContent = on ? t('galUploading') : t(label.dataset.i18n);
    });
  }

  function uploadToGallery() {
    if (uploading) return;
    if (!Gallery.ready()) { toast(t('galUploadFail')); return; }
    if (!Card.hasPhoto()) { toast(t('galNoPhoto')); go('home'); return; }
    if (navigator.onLine === false) { toast(t('galOffline')); return; }

    uploading = true;
    setUploadBusy(true);
    toast(t('galUploading'));

    cardToJpeg(1600, 0.88)
      .then(function (blob) {
        if (!blob) throw new Error('no-image');
        return Gallery.upload(blob, {
          name: (S.name || '').trim() || t('yourName'),
          country: countryName(S.country) || S.country,
          city: (S.city || '').trim() || countryName(S.country) || S.country,
        });
      })
      .then(function () {
        uploading = false;
        setUploadBusy(false);
        toast(t('galUploaded'));
        go('gallery');
      })
      .catch(function () {
        uploading = false;
        setUploadBusy(false);
        toast(t('galUploadFail'));
      });
  }

  /* -------------------------------------------------------------- tabs */
  function go(tab) {
    $$('.screen').forEach(function (s) { s.hidden = s.dataset.screen !== tab; });
    $$('.tab').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === tab)); });
    if (tab === 'home') redrawCard();
    if (tab === 'gallery') Gallery.refresh();
    if (tab === 'alarm' && !adhanChecked) { adhanChecked = true; detectAdhan(); }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------------------------------------------------------------- init */
  function startApp() {
    $('#onboarding').hidden = true;
    $('#shell').hidden = false;
    applyLang();
    buildCountrySelect();
    buildCityList();
    buildMethodSelect();
    buildSoundSelect();
    syncForm();
    applyTheme();
    renderStreak();
    go('home');
    redrawCard();
    refreshTimes(true).then(function () { renderTimes(); checkMissedAlarm(); });
    setInterval(tick, 1000);
  }

  function bindOnboarding() {
    $$('.lang-switch button').forEach(function (b) {
      b.addEventListener('click', function () {
        S.lang = b.dataset.lang;
        save();
        applyLang();
        buildCountrySelect();
        buildCityList();
        buildMethodSelect();
        buildSoundSelect();
      });
    });

    $('#inCountry').addEventListener('change', function () {
      S.country = this.value;
      S.lat = null;
      S.lon = null;
      if (METHOD_BY_COUNTRY[S.country]) S.method = METHOD_BY_COUNTRY[S.country];
      const set = CITIES[S.country] || [];
      if (set.length) {
        S.city = cityLabel(set[0]);
        S.cityQuery = set[0][1];
        $('#inCity').value = S.city;
      } else {
        S.city = '';
        S.cityQuery = '';
        $('#inCity').value = '';
      }
      buildCityList();
      save();
    });

    $('#btnGeo').addEventListener('click', function () { geolocate($('#geoHint')); });

    $('#onbForm').addEventListener('submit', function (e) {
      e.preventDefault();
      const name = $('#inName').value.trim();
      const city = $('#inCity').value.trim();
      const err = $('#onbErr');
      err.hidden = true;
      $('#inName').classList.remove('invalid');
      if (!name) {
        err.textContent = t('errName');
        err.hidden = false;
        $('#inName').classList.add('invalid');
        $('#inName').focus();
        return;
      }
      if (!city && (S.lat == null || S.lon == null)) {
        err.textContent = t('errCity');
        err.hidden = false;
        $('#inCity').classList.add('invalid');
        $('#inCity').focus();
        return;
      }
      S.name = name;
      S.city = city || S.city;
      S.cityQuery = cityQueryFor(S.city);
      S.onboarded = true;
      save();
      startApp();
    });
  }

  function bindShell() {
    $$('.tab').forEach(function (b) {
      b.addEventListener('click', function () { go(b.dataset.tab); });
    });

    $('#btnTheme').addEventListener('click', function () {
      const resolved = document.documentElement.getAttribute('data-theme');
      S.theme = resolved === 'light' ? 'dark' : 'light';
      save();
      applyTheme();
      applyLang();
    });

    // photos
    $('#btnCamera').addEventListener('click', function () { $('#fileCamera').click(); });
    $('#btnGallery').addEventListener('click', function () { $('#fileGallery').click(); });
    $('#fileGallery').addEventListener('change', function () { loadPhotoFile(this.files[0]); this.value = ''; });
    $('#fileCamera').addEventListener('change', function () { loadPhotoFile(this.files[0]); this.value = ''; });
    $('#btnClear').addEventListener('click', function () {
      Card.clearPhoto();
      $('#previewEmpty').classList.remove('hide');
      $('#zoomRow').hidden = true;
      $('#btnClear').hidden = true;
    });
    $('#zoom').addEventListener('input', function () { Card.setZoom(+this.value); });

    // drag to reposition
    const cv = $('#card');
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    cv.addEventListener('pointerdown', function (e) {
      if (!Card.hasPhoto()) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      const rect = cv.getBoundingClientRect();
      const k = Card.W / rect.width;
      Card.pan((e.clientX - lastX) * k, (e.clientY - lastY) * k);
      lastX = e.clientX;
      lastY = e.clientY;
    });
    cv.addEventListener('pointerup', function () { dragging = false; });
    cv.addEventListener('pointercancel', function () { dragging = false; });

    $('#btnShuffle').addEventListener('click', function () {
      S.quoteShift = (S.quoteShift || 0) + 1;
      save();
      redrawCard();
    });
    $('#btnShare').addEventListener('click', shareCard);
    if ($('#btnUpload')) $('#btnUpload').addEventListener('click', uploadToGallery);
    if ($('#galUpload')) $('#galUpload').addEventListener('click', uploadToGallery);
    $('#btnDownload').addEventListener('click', function () {
      Card.toBlob().then(function (blob) {
        if (!blob) { toast(t('shareFail')); return; }
        downloadBlob(blob);
        markShared();
        toast(t('saved'));
      });
    });

    // alarm
    $('#alarmToggle').addEventListener('change', function () {
      S.alarmOn = this.checked;
      save();
      if (S.alarmOn) {
        audioCtx();
        if ('Notification' in window && Notification.permission === 'default') {
          Notification.requestPermission();
        }
        requestWakeLock();
        toast(t('alarmOn'));
      } else {
        toast(t('alarmOff'));
      }
    });
    $('#soundSelect').addEventListener('change', function () {
      S.sound = this.value;
      save();
      playOnce(S.sound);
    });
    $('#btnTestSound').addEventListener('click', function () {
      audioCtx();
      playOnce(S.sound === 'off' ? 'chime' : S.sound);
    });
    $('#btnNotif').addEventListener('click', function () {
      if (!('Notification' in window)) { toast(t('notifUnsupported')); return; }
      if (Notification.permission === 'granted') { toast(t('notifOn')); return; }
      if (Notification.permission === 'denied') { toast(t('notifDenied')); return; }
      Notification.requestPermission().then(function (p) {
        toast(p === 'granted' ? t('notifOn') : t('notifDenied'));
      });
    });
    $('#btnStopAlarm').addEventListener('click', function () {
      stopSound();
      $('#alarmOverlay').hidden = true;
    });

    // settings
    $$('.seg [data-setlang]').forEach(function (b) {
      b.addEventListener('click', function () {
        S.lang = b.dataset.setlang;
        save();
        applyLang();
        buildCountrySelect();
        buildCityList();
        buildMethodSelect();
        buildSoundSelect();
        syncForm();
        renderTimes();
        redrawCard();
      });
    });
    $$('.seg [data-theme-opt]').forEach(function (b) {
      b.addEventListener('click', function () {
        S.theme = b.dataset.themeOpt;
        save();
        applyTheme();
        applyLang();
      });
    });
    $('#setName').addEventListener('input', function () {
      S.name = this.value.slice(0, 24);
      save();
      redrawCard();
    });
    $('#setCountry').addEventListener('change', function () {
      S.country = this.value;
      S.lat = null;
      S.lon = null;
      if (METHOD_BY_COUNTRY[S.country]) S.method = METHOD_BY_COUNTRY[S.country];
      const set = CITIES[S.country] || [];
      if (set.length) { S.city = cityLabel(set[0]); S.cityQuery = set[0][1]; }
      buildCityList();
      buildMethodSelect();
      syncForm();
      save();
      refreshTimes();
    });
    $('#setCity').addEventListener('change', function () {
      S.city = this.value.trim();
      S.cityQuery = cityQueryFor(S.city);
      S.lat = null;
      S.lon = null;
      save();
      refreshTimes();
    });
    $('#setMethod').addEventListener('change', function () {
      S.method = parseInt(this.value, 10) || 3;
      save();
      refreshTimes();
    });
    $('#btnGeo2').addEventListener('click', function () { geolocate($('#geoHint2')); });
    $('#btnRefresh').addEventListener('click', function () { refreshTimes(); });
    $('#btnReset').addEventListener('click', function () {
      if (!confirm(t('confirmReset'))) return;
      try {
        localStorage.removeItem(KEY);
        localStorage.removeItem(TIMES_KEY);
      } catch (e) { /* ignore */ }
      location.reload();
    });

    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', function () {
      if (S.theme === 'auto') applyTheme();
    });

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        tick();
        if (S.alarmOn) requestWakeLock();
      }
    });
  }

  let wakeLock = null;
  function requestWakeLock() {
    if (!('wakeLock' in navigator)) return;
    if (wakeLock) return;
    navigator.wakeLock.request('screen').then(function (l) {
      wakeLock = l;
      l.addEventListener('release', function () { wakeLock = null; });
    }).catch(function () { /* not allowed here */ });
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (!/^https?:$/.test(location.protocol)) return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache unavailable */ });
    });
  }

  function init() {
    if (!S.onboarded) {
      S.lang = S.lang || detectLang();
      S.country = S.country || detectCountry();
    }
    Card.init();
    bindOnboarding();
    bindShell();
    Gallery.setTranslator(t);
    Gallery.bind({ toast: toast });
    applyTheme();
    applyLang();
    buildCountrySelect();
    buildCityList();
    buildMethodSelect();
    buildSoundSelect();
    syncForm();
    if ($('#appVersion')) $('#appVersion').textContent = 'v' + VERSION;

    const ready = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    ready.then(function () {
      if (S.onboarded) {
        startApp();
      } else {
        if (S.lang) { /* detected */ }
        // prefill city for the detected country
        const set = CITIES[S.country] || [];
        if (set.length && !$('#inCity').value) {
          S.city = cityLabel(set[0]);
          S.cityQuery = set[0][1];
          $('#inCity').value = S.city;
        }
        $('#inName').focus();
        redrawCard();
      }
    });

    registerSW();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

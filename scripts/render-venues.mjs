import { access, mkdir, readFile, readdir, rm, rmdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { regionalLabels } from './venue-map-labels.mjs';
import { mapGuideCopy } from './venue-map-guide.mjs';
import { venuePhoto, venueContact } from '../venues/detail-extras.js';
import { venuePagePath, venueEntityId, renderVenuePage } from './venue-pages.mjs';

const root = new URL('../', import.meta.url);
const origin = 'https://deepsurf.app';
const mapPath = '/RapidSurfingMap';
// UTC date of this content update, independent of the venues' source-check dates.
const pageModified = '2026-12-02';
const editions = {
  china: {},
  europe: { center: [49, 12] },
  'north-america': { center: [39, -104] },
};
const mapLink = (edition, language) => `${mapPath}?region=${edition}${language === 'de' ? '&lang=de' : ''}`;
const googleMaps = (venue) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venue.name} ${venue.address}`)}`;
const escape = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const json = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
const cities = { '北京': '北京', '上海': '上海', '杭州·建德': '杭州·建德', '湖州': '湖州', '成都': '成都', '昆明': '昆明' };

export const venueLabels = {
  zh: {
    visitDetails: '官网与联系方式', venuePage: '场馆资料页', website: '场馆官网', phone: '电话', parkPhone: '场地总机', contactSource: '联系方式来源', photoAdjusted: '已缩放为网页图', email: '邮箱', contactPage: '联系场馆', photoPage: '查看场馆照片', venueExterior: '场馆外观', hostExterior: '所在建筑外观', venueSite: '所在水上运动园区（旧照）', wavePhoto: '浪池实景',
    lang: 'zh-Hans', locale: 'zh-CN', home: '/zh/', title: '中国 Rapid Surfing 深水冲浪地图｜Rapid Surf Map',
    description: '用 Rapid Surf Map 查找中国 Rapid Surfing（深水冲浪）场馆，按城市、室内外和季节开放筛选，查看官网、预约来源及导航。',
    heading: '冲浪地图', edition: '中国版', eyebrow: '', intro: 'Rapid Surfing 场馆',
    subtitle: 'Rapid Surf Map · Rapid Surfing Venues', skip: '跳转到场馆列表', homeLabel: '返回 DeepSurfCut 官网',
    about: '关于这份地图', search: '搜索城市或场馆', searchPlaceholder: '想去哪里冲浪？', clearSearch: '清除搜索',
    all: '全部', allCities: '全部城市', indoor: '室内', outdoor: '室外', seasonal: '季节开放', venues: '处浪点', saved: '已收藏', save: '收藏场馆', unsave: '取消收藏',
    savedToast: '已加入收藏', removedToast: '已取消收藏', mapLoading: '正在加载地图…', mapError: '地图暂时无法加载，仍可浏览场馆和打开导航。', retry: '重试',
    noResults: '还没有匹配的浪点', noResultsHint: '换个关键词，或试试其他城市。', noSaved: '还没有收藏的场馆', noSavedHint: '轻点场馆旁的收藏按钮，把想去的浪点留在这里。',
    reset: '清除筛选', results: '{count} 处浪点', favoritesCount: '已收藏 {count} 处', nearby: '附近',
    locationLoading: '正在获取你的位置…', locationError: '暂时无法获取位置，请稍后重试。', locationDenied: '未获得定位权限。你仍可按城市查找场馆。',
    locationUnsupported: '当前浏览器不支持定位。', locationFound: '已定位到你附近', locationTimeout: '定位超时，请稍后重试。',
    noPosition: '位置待确认', approximate: '大致位置', sitePosition: '场址位置', exactPosition: '场馆位置',
    source: '资料来源', sources: '参考资料', updated: '资料更新', address: '场馆地址', opening: '开放安排', overview: '关于场馆',
    directions: '打开导航', amap: '高德地图', baidu: '百度地图', apple: 'Apple 地图', share: '分享场馆', copy: '复制链接', copyAddress: '复制地址', copied: '链接已复制', shareCopied: '场馆链接已复制',
    shareTitle: '一起去这里冲浪', shareError: '暂时无法分享，请复制浏览器地址。', viewMap: '在地图上查看', close: '关闭', kilometer: '公里',
    filters: '筛选', filterCount: '{count} 项筛选', clear: '清除', details: '场馆详情', moreInfo: '更多信息', dataNotice: '开放安排并非实时营业状态，出发前请向场馆确认。',
    loadingError: '场馆资料加载失败，请刷新页面重试。', unknownStatus: '请提前确认场次', nearestNeedsLocation: '先开启定位，即可按距离排序。',
    listView: '列表', mapView: '地图', savedView: '收藏', noSources: '暂无可链接的公开来源。', copiedAddress: '地址已复制',
    listLabel: '场馆列表', mapLabel: 'Rapid Surf Map · 中国 Rapid Surfing 深水冲浪场馆地图', locate: '定位到我', fitMap: '显示全部场馆', zoomIn: '放大地图', zoomOut: '缩小地图',
    expandSheet: '展开或收起场馆列表', sort: '排序', recommended: '推荐顺序', nameSort: '名称', nearestSort: '距离最近',
    environment: '场馆环境', seasonalOnly: '只看季节开放场馆', apply: '查看场馆', filterHint: '找到适合你这一趟的浪点。',
    aboutHeading: '关于 Rapid Surf Map', aboutIntro: '一份持续整理的中国 Rapid Surfing 场馆目录，由 DeepSurfCut 制作，聚焦商业深水固定浪。',
    aboutScope: '这份地图收录已整理的商业深水固定浪场馆。薄水层模拟冲浪、自然河流浪点以及尚待核实的项目不计入场馆数量。',
    aboutDates: '资料日期见各场馆详情。目录记录不代表场馆此刻营业；季节安排、预约和场次请以场馆最新确认为准。',
    aboutPositions: '地图区分场馆、所在园区和大致位置。标注不能代替入口确认；导航时请再次核对场馆名称与地址。',
    aboutPrivacy: '收藏和地图选择保存在当前浏览器。只有轻点定位按钮后才会请求你的位置。所选地图服务会接收加载地图及转换坐标所需的数据；网站不保存你的位置。',
    aboutMap: '使用百度地图浏览场馆，也可通过地图菜单切换备用地图。地图加载失败时，仍可阅读场馆资料并打开导航。',
    mapProvider: '地图服务', mapServiceMark: '地图服务标识', mapAttribution: '地图版权信息', providerUnavailable: '未配置',
    attribution: '地图数据', noScript: '启用 JavaScript 可使用互动地图、筛选与收藏；以下场馆资料仍可直接阅读。',
  },

};

const iconPaths = {
  wave: '<path d="M2 14c3-7 6-10 10-8 3 1 3 5 1 6 4-1 7 1 9 4M2 19c3-2 5-2 8 0s5 2 8 0 4-1 4-1"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  filters: '<path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  pin: '<path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  locate: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  fit: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/><path d="m8 8 8 8m0-8-8 8"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  bookmark: '<path d="M6 4h12v17l-6-4-6 4V4Z"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  arrow: '<path d="M7 17 17 7M7 7h10v10"/>',
};
const icon = (name, className = '') => `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || iconPaths.wave}</svg>`;

function venueCard(venue, t, international) {
  const localized = venue;
  const copyLang = t.lang;
  const thumbnail = venue.thumbnail?.url || venue.photo?.url;
  const positionLabel = venue.position?.accuracy === 'venue' ? t.exactPosition : venue.position?.accuracy === 'site' ? t.sitePosition : t.approximate;
  const sourceLinks = (venue.sources || []).map((source) => `<li><a href="${escape(source.url)}" target="_blank" rel="noopener noreferrer">${escape(source.label)}${icon('arrow')}</a></li>`).join('');
  return `
          <article class="venue-card" id="venue-${escape(venue.id)}" data-id="${escape(venue.id)}" aria-labelledby="title-${escape(venue.id)}">
            <div class="venue-card-main">
              <a class="venue-open" href="${escape(venue.detailUrl)}" data-locate="${escape(venue.id)}" aria-label="${t.viewMap} · ${escape(venue.name)}">
                <span class="venue-number" aria-hidden="true">${thumbnail ? `<img src="${escape(thumbnail)}" alt="" width="160" height="160" loading="lazy" decoding="async">` : icon('wave')}</span>
                <span class="venue-copy">
                  <span class="venue-meta"><span class="venue-city">${escape(cities[venue.city] || venue.city)}</span><span class="venue-distance" hidden></span></span>
                  <h3 id="title-${escape(venue.id)}" lang="${copyLang}">${escape(localized.shortName || localized.name)}</h3>
                  <span class="venue-tags"><span class="badge ${venue.environment === 'outdoor' ? 'badge-outdoor' : 'badge-indoor'}">${escape(t[venue.environment] || venue.environment)}</span>${venue.seasonal ? `<span class="badge badge-seasonal">${t.seasonal}</span>` : ''}</span>
                  <span class="venue-summary" lang="${copyLang}">${escape(localized.summary)}</span>
                </span>
                ${icon('pin', 'card-chevron')}
              </a>
              <button class="save-button icon-button enhance-only" type="button" data-save="${escape(venue.id)}" aria-label="${t.save} · ${escape(localized.name)}" aria-pressed="false">${icon('bookmark')}</button>
            </div>
            <a class="venue-more-info enhance-only" href="${escape(venue.detailUrl)}" data-open="${escape(venue.id)}" aria-label="${t.moreInfo} · ${escape(venue.name)}">${t.moreInfo}${icon('arrow')}</a>
            <details class="static-details">
              <summary>${t.details}</summary>${venuePhoto(venue, t)}${venueContact(venue, t)}
              <p lang="${copyLang}">${escape(localized.description)}</p>
              <h4>${t.address}</h4><p lang="${copyLang}">${escape(localized.address)}</p>
              <p class="position-note">${positionLabel}${venue.position?.label ? ` · <span lang="${copyLang}">${escape(venue.position.label)}</span>` : ''}</p>
              <h4>${t.opening}</h4><p lang="${copyLang}">${escape(localized.seasonNote || t.unknownStatus)}</p>
              <p>${t.dataNotice}</p>
              <p>${t.updated}: <time datetime="${escape(venue.verifiedAt)}">${escape(venue.verifiedAt)}</time></p>
              <h4>${t.sources}</h4>${sourceLinks ? `<ul class="source-links">${sourceLinks}</ul>` : `<p>${t.noSources}</p>`}
              <a class="external-navigation" href="${escape(international ? googleMaps(venue) : `https://api.map.baidu.com/place/search?query=${encodeURIComponent(venue.name)}&region=${encodeURIComponent(venue.city)}&output=html&src=webapp.deepsurf.venues`)}" target="_blank" rel="noopener noreferrer">${international ? t.google : t.baidu}${icon('arrow')}</a>
            </details>
          </article>`;
}

function localizedVenue(venue, language) {
  const { i18n, ...base } = venue;
  if (language === 'zh') return { ...base, ...i18n?.zh };
  const copy = i18n?.[language];
  if (!copy) throw new Error(`Missing ${language} translation for ${venue.id}`);
  const german = language === 'de';
  return {
    ...base, ...copy,
    position: {
      ...base.position,
      label: base.position.accuracy === 'approximate'
        ? (german ? 'Ungefähre Position. Suche für die Anfahrt nach dem Namen der Anlage.' : 'Approximate location. Use the venue name for directions.')
        : (german ? 'Markierung des Geländes. Nutze die Adresse für die Anfahrt.' : 'Site marker. Use the address for directions.'),
    },
    sources: base.sources.map((source, index) => ({
      url: source.url,
      label: index === 0 ? (german ? 'Buchung und Öffnung' : 'Booking and opening information')
        : (german ? 'Weitere Quelle' : 'Additional source'),
    })),
  };
}

export function renderVenues(data, edition = 'china', language = 'zh', venueRegions = {}) {
  const { center } = editions[edition];
  const international = edition !== 'china';
  const base = regionalLabels[language] || venueLabels.zh;
  const regionNames = base.regions || ['中国', '欧洲', '北美'];
  const label = regionNames[Object.keys(editions).indexOf(edition)];
  const t = !international ? base : language === 'de' ? {
    ...base, title: 'Rapid Surfing in Europa: Standorte | Rapid Surf Map', intro: 'Rapid Surfing in Europa',
    description: 'Mit Rapid Surf Map Anlagen für Rapid Surfing in Europa finden: Anlagen filtern, Quellen, Betreiber-Websites, Buchungsinformationen und Anfahrt ansehen.',
    mapLabel: 'Rapid Surf Map · Karte zum Rapidsurfen in Europa',
    aboutIntro: 'Ein Verzeichnis von Anlagen für Rapid Surfing in Europa, zusammengestellt von DeepSurfCut.',
  } : {
    ...base, title: `Rapid Surfing Venues in ${label} | Rapid Surf Map`, intro: `Rapid surfing in ${edition === 'north-america' ? 'North America' : 'Europe'}`,
    description: `Find rapid surfing venues in ${edition === 'north-america' ? 'North America' : 'Europe'} with Rapid Surf Map. Filter venues and check sources, operator websites, booking information and directions.`,
    mapLabel: `Rapid Surf Map · Rapid surfing venues in ${label}`,
    aboutIntro: `A rapid surfing venue directory in ${edition === 'north-america' ? 'North America' : 'Europe'}, by DeepSurfCut.`,
  };
  const viewUrl = origin + mapLink(edition, language);
  const url = viewUrl;
  const guide = mapGuideCopy[language];
  const guidePath = language === 'zh' ? '/zh/' : language === 'de' ? '/de/' : '/';
  const languageAlternates = edition === 'europe'
    ? [['en', mapLink('europe', 'en')], ['de', mapLink('europe', 'de')], ['x-default', mapLink('europe', 'en')]]
      .map(([lang, path]) => `<link rel="alternate" hreflang="${lang}" href="${escape(origin + path)}">`).join('\n  ')
    : '';
  const regionNav = `<nav class="edition-nav" aria-label="${base.regionPicker || '冲浪地图地区'}">${Object.keys(editions).map((key, index) =>
    `<a href="${escape(mapLink(key, key === edition ? language : 'en'))}"${key === edition ? ' aria-current="page"' : ''}>${regionNames[index]}</a>`).join('')}</nav>`;
  const languageNav = edition === 'europe' ? `<nav class="edition-nav language-nav" aria-label="${base.languages}">
    ${[['en', 'English'], ['de', 'Deutsch']].map(([key, name]) => `<a data-map-lang="${key}" lang="${key}" href="${escape(mapLink(edition, key))}"${key === language ? ' aria-current="page"' : ''}>${name}</a>`).join('')}</nav>` : '';
  data = { ...data, venues: data.venues.map(venue => ({ ...localizedVenue(venue, language), detailUrl: venuePagePath(venue.id, language) })) };
  const count = data.venues.length;
  const actualCities = [...new Set(data.venues.map((venue) => venue.city))];
  const schemas = {
    '@context': 'https://schema.org', '@type': 'CollectionPage', '@id': `${url}#webpage`,
    url, name: t.title, alternateName: ['Rapid Surf Map', 'Rapid Surfing Map'], description: t.description, inLanguage: t.lang, dateModified: pageModified,
    isPartOf: { '@id': `${origin}/#website` },
    about: { '@type': 'Thing', name: 'Rapid Surfing', description: guide.definition },
    primaryImageOfPage: { '@type': 'ImageObject', url: `${origin}/assets/rapid-surf-map-social-20261118.png`, width: 1200, height: 630 },
    mainEntity: { '@type': 'ItemList', '@id': `${url}#venues`, numberOfItems: count, itemListElement: data.venues.map((venue, i) => ({
      '@type': 'ListItem', position: i + 1, name: venue.name, description: venue.summary, url: origin + venue.detailUrl,
      item: { '@type': 'Place', '@id': venueEntityId(venue.id, language), url: origin + venue.detailUrl, name: venue.name, description: venue.summary, address: venue.address },
    })) },
  };
  return `<!DOCTYPE html>
<html lang="${t.lang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#f2f2f7">
  <meta name="description" content="${escape(t.description)}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="${escape(t.heading)}">
  <title>${escape(t.title)}</title>
  <link rel="canonical" href="${escape(url)}">
${languageAlternates ? `  ${languageAlternates}\n` : ''}  <meta property="og:type" content="website">
  <meta property="og:site_name" content="DeepSurfCut">
  <meta property="og:locale" content="${t.locale.replace('-', '_')}">
  <meta property="og:title" content="${escape(t.title)}">
  <meta property="og:description" content="${escape(t.description)}">
  <meta property="og:url" content="${escape(url)}">
  <meta property="og:image" content="${origin}/assets/rapid-surf-map-social-20261118.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${escape(guide.socialAlt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escape(t.title)}">
  <meta name="twitter:description" content="${escape(t.description)}">
  <meta name="twitter:image" content="${origin}/assets/rapid-surf-map-social-20261118.png">
  <meta name="twitter:image:alt" content="${escape(guide.socialAlt)}">
  <link rel="icon" href="/assets/favicon-96.png" sizes="96x96" type="image/png">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png" sizes="180x180">
  <link rel="stylesheet" href="/assets/vendor/leaflet/leaflet.css">
  <link rel="stylesheet" href="/venues/map.css?v=20261202-location-1">
  <script src="/assets/vendor/leaflet/leaflet.js" defer></script>
  <script type="module" src="/venues/map.js?v=20261202-location-1"></script>
  <script type="application/ld+json">${json(schemas)}</script>
</head>
<body data-lang="${language}">
  <a class="skip-link" href="#venue-list">${t.skip}</a>
  <main class="map-app">
    <h1 class="sr-only">${t.mapLabel}</h1>
    <section class="map-stage enhance-only" aria-label="${t.mapLabel}">
      <div id="map" role="region" aria-label="${t.mapLabel}" tabindex="0"></div>
      <aside id="selected-venue" class="selected-venue" aria-live="polite" hidden>
        <div><strong id="selected-venue-name"></strong><span id="selected-venue-city"></span></div>
        <a id="selected-venue-info" href="#">${t.moreInfo}${icon('arrow')}</a>
        <button id="clear-selection" class="icon-button" type="button" aria-label="${t.close}">${icon('close')}</button>
      </aside>
      <button id="about-open" class="icon-button map-about-control enhance-only" type="button" aria-label="${t.about}" aria-haspopup="dialog" aria-controls="about-dialog">${icon('info')}</button>
      <div id="map-message" class="map-message" role="status"><span>${t.mapLoading}</span><button id="map-retry" type="button" hidden>${t.retry}</button></div>
      <div class="map-controls">
        <button id="locate" class="icon-button" type="button" aria-label="${t.locate}" title="${t.locate}">${icon('locate')}</button>
        <button id="fit-map" class="icon-button" type="button" aria-label="${t.fitMap}" title="${t.fitMap}">${icon('fit')}</button>
        <div class="zoom-controls"><button id="zoom-in" class="icon-button" type="button" aria-label="${t.zoomIn}">${icon('plus')}</button><button id="zoom-out" class="icon-button" type="button" aria-label="${t.zoomOut}">${icon('minus')}</button></div>
      </div>
      <div class="map-attribution"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a></div>
      <div id="provider-attribution" class="provider-attribution" aria-label="${t.mapServiceMark}" hidden></div>
    </section>
    <aside id="explore-sheet" class="explore-sheet" aria-label="${t.listLabel}">
      <button id="sheet-handle" class="sheet-handle enhance-only" type="button" aria-label="${t.expandSheet}" aria-expanded="false" aria-controls="venue-list"><span></span></button>
      <div class="sheet-header">
        <h2>${t.intro}</h2><p class="sheet-subtitle" lang="${international ? t.lang : 'en'}">${t.subtitle}</p>
        ${regionNav}${languageNav}
        <div class="search-row enhance-only"><div class="search-box">${icon('search')}<input id="search" type="search" placeholder="${t.searchPlaceholder}" aria-label="${t.search}" autocomplete="off" enterkeyhint="search"><button id="clear-search" class="icon-button" type="button" aria-label="${t.clearSearch}" hidden>${icon('close')}</button></div><button id="filter-open" class="filter-button icon-button" type="button" aria-label="${t.filters}" aria-haspopup="dialog">${icon('filters')}</button></div>
        <div id="city-filters" class="filter-chips enhance-only" aria-label="${t.allCities}"><button type="button" class="chip active" data-city="all" aria-pressed="true">${t.allCities}</button>${actualCities.map((city) => `<button type="button" class="chip" data-city="${escape(city)}" aria-pressed="false">${escape(cities[city] || city)}</button>`).join('')}</div>
        <div id="active-filters" class="active-filters" hidden></div>
      </div>
      <div class="list-heading"><p><strong id="result-count" aria-live="polite">${count}</strong> <span id="result-label">${t.venues}</span></p><label class="sort-control enhance-only"><span class="sr-only">${t.sort}</span><select id="sort"><option value="recommended">${t.recommended}</option><option value="name">${t.nameSort}</option><option value="nearest">${t.nearestSort}</option></select></label></div>
      <noscript><p class="no-script-note">${t.noScript}<br><a href="${t.home}">${t.homeLabel}</a></p></noscript>
      <div id="venue-list" class="venue-list" tabindex="-1">
        <details id="map-guide" class="directory-guide">
          <summary>${guide.summary}</summary>
          <div class="directory-guide-content">
            <p>${guide.intro}</p>
            <h3>${guide.definitionHeading}</h3><p>${guide.definition} <a href="https://rapidsurfleague.com/rapid-surfing/" target="_blank" rel="noopener noreferrer">${guide.definitionSource}</a></p>
            <p>${guide.scope}</p>
            <h3>${guide.findHeading}</h3><p>${guide.find}</p>
            <h3>${guide.sourcesHeading}</h3><p>${guide.sources}</p>
            <h3>${guide.editingHeading}</h3><p>${guide.editing} <a href="${guidePath}surf-video-editing/#rapid-surfing">${guide.editingLink}</a> ${guide.connector} <a href="${guidePath}portrait-follow/">${guide.followLink}</a>${guide.end}</p>
          </div>
        </details>${data.venues.map(venue => venueCard(venue, t, international)).join('')}
        <div id="empty-state" class="empty-state" hidden>${icon('wave')}<h3>${t.noResults}</h3><p>${t.noResultsHint}</p><button id="reset-filters" type="button">${t.reset}</button></div>
      </div>
      <p class="directory-note">${t.dataNotice}</p>
    </aside>
  </main>
  <nav class="tab-bar enhance-only" aria-label="${t.heading}"><button type="button" data-view="map" aria-current="page">${icon('map')}<span>${t.mapView}</span></button><button type="button" data-view="list">${icon('list')}<span>${t.listView}</span></button><button type="button" data-view="saved">${icon('bookmark')}<span>${t.savedView}</span><span id="saved-count" class="saved-count" hidden>0</span></button></nav>
  <dialog id="venue-detail" class="venue-detail" aria-label="${t.details}"><button id="detail-close" class="dialog-close icon-button" type="button" aria-label="${t.close}">${icon('close')}</button><div id="detail-content"></div></dialog>
  <dialog id="filter-dialog" class="filter-dialog" aria-labelledby="filter-title"><form method="dialog">
    <div class="dialog-heading"><div><p class="sheet-kicker">${t.heading}</p><h2 id="filter-title">${t.filters}</h2></div><button class="icon-button" type="submit" value="cancel" aria-label="${t.close}">${icon('close')}</button></div>
    <p class="dialog-intro">${t.filterHint}</p>
    <fieldset><legend>${t.environment}</legend><div class="environment-options">${['all', 'indoor', 'outdoor'].map((environment) => `<label><input type="radio" name="environment" value="${environment}"${environment === 'all' ? ' checked' : ''}><span>${t[environment]}</span></label>`).join('')}</div></fieldset>
    <label class="switch-row"><span>${t.seasonalOnly}</span><input id="seasonal-only" type="checkbox"><span class="switch-track" aria-hidden="true"></span></label>
    <div class="dialog-actions"><button id="filter-reset" class="secondary-button" type="button">${t.reset}</button><button id="filter-apply" class="primary-button" type="submit" value="apply">${t.apply}</button></div>
  </form></dialog>
  <dialog id="about-dialog" class="about-dialog" aria-labelledby="about-title"><button id="about-close" class="dialog-close icon-button" type="button" aria-label="${t.close}">${icon('close')}</button><h2 id="about-title">${t.aboutHeading}</h2><p class="about-intro">${t.aboutIntro}</p><label class="map-provider-control"${international ? ' hidden' : ''}>${icon('map')}<span>${t.mapProvider}</span><select id="map-provider" disabled>${international ? '' : `<option value="baidu" hidden>${t.baidu}</option><option value="amap" hidden>${t.amap}</option>`}<option value="osm" selected>OpenStreetMap</option></select></label><p>${t.aboutScope}</p><p>${t.aboutDates}</p><p>${t.aboutPositions}</p><p>${t.aboutPrivacy}</p><p>${t.aboutMap}</p><div class="provider-links">${international ? '' : `<a data-provider-info="amap" hidden href="https://lbs.amap.com/" target="_blank" rel="noopener noreferrer">${t.amap}</a><a href="https://lbs.baidu.com/" target="_blank" rel="noopener noreferrer">${t.baidu}</a>`}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a></div><section id="provider-legal-attribution" class="provider-legal-attribution" aria-label="${t.mapAttribution}" hidden></section><a class="about-home-link" href="${t.home}">${t.homeLabel}</a></dialog>
  <div id="toast" class="toast" role="status" hidden></div>
  <script type="application/json" id="map-config">${json({ lang: language, locale: t.locale, home: t.home, url, viewUrl, edition, center, labels: t, cities: international ? {} : cities, venues: data.venues, venueRegions })}</script>
</body>
</html>
`;
}

function venueSitemap(source, profiles) {
  let mapViews = 0;
  const preserved = source.replace(/(^|\n)[ \t]*<url>[\s\S]*?<\/url>/g, (entry) => {
    const location = entry.match(/<loc>([^<]+)<\/loc>/)?.[1];
    if (/^https:\/\/deepsurf\.app\/(?:zh\/|de\/)?rapid-surf-map\/venues\//.test(location || '')) return '';
    if (location?.startsWith(`${origin}${mapPath}?`)) {
      mapViews++;
      return entry.replace(/<lastmod>[^<]+<\/lastmod>/, `<lastmod>${pageModified}</lastmod>`);
    }
    return entry;
  });
  if (mapViews !== 4 || !preserved.includes('</urlset>')) throw new Error('Expected four canonical map views in sitemap.');
  const entries = profiles.map(({ url, id, edition }) => {
    const alternates = edition === 'europe' ? [['en', venuePagePath(id, 'en')], ['de', venuePagePath(id, 'de')], ['x-default', venuePagePath(id, 'en')]]
      .map(([language, path]) => `<xhtml:link rel="alternate" hreflang="${language}" href="${escape(origin + path)}" />`).join('') : '';
    return `  <url><loc>${escape(url)}</loc><lastmod>${pageModified}</lastmod>${alternates}</url>`;
  }).join('\n');
  return preserved.replace(/\n<\/urlset>/, `\n${entries}\n</urlset>`);
}

async function pruneVenuePages(outputs, check) {
  const expected = new Set(outputs.map(([path]) => path));
  for (const prefix of ['rapid-surf-map/venues', 'zh/rapid-surf-map/venues', 'de/rapid-surf-map/venues']) {
    const folders = await readdir(new URL(`${prefix}/`, root), { withFileTypes: true }).catch(error => {
      if (error.code === 'ENOENT') return [];
      throw error;
    });
    for (const folder of folders.filter(entry => entry.isDirectory())) {
      const path = `${prefix}/${folder.name}/index.html`;
      if (expected.has(path)) continue;
      if (check) throw new Error(`${path} is obsolete. Run npm run venues:generate.`);
      const directory = new URL(`${prefix}/${folder.name}/`, root);
      const files = await readdir(directory);
      if (files.length !== 1 || files[0] !== 'index.html') throw new Error(`Unexpected files in generated venue folder: ${prefix}/${folder.name}`);
      await rm(new URL(path, root));
      await rmdir(directory);
    }
  }
}

export async function renderVenuePages({ check = false } = {}) {
  const data = JSON.parse(await readFile(new URL('content/venues.json', root), 'utf8'));
  if (!Array.isArray(data.venues) || !data.venues.length) throw new Error('Venue directory must not be empty.');
  const ids = data.venues.map((venue) => venue.id);
  if (new Set(ids).size !== ids.length || ids.some((id) => !/^[a-z0-9-]+$/.test(id))) throw new Error('Venue IDs must be unique URL-safe slugs.');
  const allData = { china: data };
  const outputs = [['venues/data.json', JSON.stringify(data, null, 2) + '\n']];
  for (const edition of ['europe', 'north-america']) {
    const regional = JSON.parse(await readFile(new URL(`content/venues-${edition}.json`, root), 'utf8'));
    const regionalIds = regional.venues.map((venue) => venue.id);
    if (!regionalIds.length || new Set(regionalIds).size !== regionalIds.length || regionalIds.some((id) => !/^[a-z0-9-]+$/.test(id))) {
      throw new Error(`Invalid venue IDs for ${edition}.`);
    }
    allData[edition] = regional;
  }
  const extras = JSON.parse(await readFile(new URL('content/venue-directory-details.json', root), 'utf8'));
  const venueRegions = Object.fromEntries(Object.entries(allData).flatMap(([region, { venues }]) => venues.map(({ id }) => [id, region])));
  if (Object.keys(venueRegions).length !== Object.values(allData).reduce((count, { venues }) => count + venues.length, 0)) {
    throw new Error('Venue IDs must be unique across regions.');
  }
  for (const [id, entry] of Object.entries(extras)) {
    if (!Object.hasOwn(venueRegions, id)) throw new Error(`Unknown venue details: ${id}`);
    for (const link of [entry.website, entry.contact?.url, entry.contact?.source, entry.photoPage, entry.thumbnail?.source, entry.photo?.source, entry.photo?.licenseUrl].filter(Boolean)) {
      if (new URL(link).protocol !== 'https:') throw new Error(`Invalid venue details link: ${id}`);
    }
    if (entry.contact?.phone && !/^\+[0-9][0-9 ()-]+$/.test(entry.contact.phone)) throw new Error(`Invalid venue phone: ${id}`);
    if (entry.contact?.email && !/^[^\s@?]+@[^\s@?]+\.[^\s@?]+$/.test(entry.contact.email)) throw new Error(`Invalid venue email: ${id}`);
    if (entry.thumbnail) {
      if (!/^\/venues\/thumbnails\/[a-z0-9-]+\.webp$/.test(entry.thumbnail.url) || !entry.thumbnail.source) {
        throw new Error(`Invalid venue thumbnail: ${id}`);
      }
      await access(new URL(entry.thumbnail.url.slice(1), root));
    }
    if (entry.photo) {
      if (!/^\/venues\/photos\/[a-z0-9-]+\.webp$/.test(entry.photo.url) || !entry.photo.credit || !entry.photo.license || !['venueExterior', 'hostExterior', 'venueSite', 'wavePhoto'].includes(entry.photo.kind) || ![entry.photo.width, entry.photo.height].every(n => Number.isInteger(n) && n > 0)) {
        throw new Error(`Invalid venue photo: ${id}`);
      }
      await access(new URL(entry.photo.url.slice(1), root));
    }
  }
  for (const edition of Object.values(allData)) {
    edition.venues = edition.venues.map(venue => ({ ...venue, ...extras[venue.id] }));
  }
  outputs[0][1] = JSON.stringify(data, null, 2) + '\n';
  outputs.push(['RapidSurfingMap.html', renderVenues(data, 'china', 'zh', venueRegions)]);
  for (const [region, language] of [['europe', 'en'], ['europe', 'de'], ['north-america', 'en']]) {
    outputs.push([`venues/editions/${region}-${language}.txt`, renderVenues(allData[region], region, language, venueRegions)]);
  }
  const profiles = [];
  for (const [edition, directory] of Object.entries(allData)) {
    const languages = edition === 'china' ? ['zh'] : edition === 'europe' ? ['en', 'de'] : ['en'];
    for (const language of languages) for (const original of directory.venues) {
      const venue = localizedVenue(original, language);
      const path = venuePagePath(venue.id, language);
      profiles.push({ id: venue.id, edition, language, url: origin + path });
      outputs.push([`${path.slice(1)}index.html`, renderVenuePage({ venue, edition, language,
        mapUrl: origin + mapLink(edition, language), labels: regionalLabels[language] || venueLabels.zh, pageModified })]);
    }
  }
  outputs.push(['sitemap.xml', venueSitemap(await readFile(new URL('sitemap.xml', root), 'utf8'), profiles)]);
  await pruneVenuePages(outputs, check);
  const legacyPages = ['venues/index.html', 'zh/venues/index.html', 'de/venues/index.html', 'RapidSurfingMap-Europe.html', 'RapidSurfingMap-USA.html', 'venues/editions/usa-en.txt'];
  for (const path of legacyPages) {
    const file = new URL(path, root);
    if (check) {
      const exists = await access(file).then(() => true, (error) => {
        if (error.code === 'ENOENT') return false;
        throw error;
      });
      if (exists) throw new Error(`${path} is obsolete. Run npm run venues:generate.`);
    } else await rm(file, { force: true });
  }
  for (const [path, content] of outputs) {
    const file = new URL(path, root);
    if (check) {
      const actual = await readFile(file, 'utf8').catch(() => '');
      if (actual !== content) throw new Error(`${path} is stale. Run npm run venues:generate.`);
    } else {
      await mkdir(new URL('./', file), { recursive: true });
      await writeFile(file, content);
    }
  }
  return data;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await renderVenuePages({ check: process.argv.includes('--check') });
  console.log(process.argv.includes('--check') ? 'Venue pages are up to date.' : 'Generated Rapid Surf Map views, venue pages and public directory data.');
}

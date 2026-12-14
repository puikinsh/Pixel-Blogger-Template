const { test } = require('node:test');
const { section, chrome, runBrowser } = require('./browser-support.cjs');
const helpers = section('function pixelFetchFeed(', '// ---- Main navigation:');
const reader = section('function pixelReadingTools()', 'initMainMenu();');
const move = section('function pixelMoveWidgetContent(', 'function initPostInjections(');
const featured = section('function initFeaturedGrid()', '// ---- Sidebar feed widgets:');
for (const width of [320, 1200]) {
  test('reader, related links and responsive covers at ' + width + 'px', {skip: !chrome}, () => {
    const body = `<link rel="canonical" href="https://example.com/story">
      <div id="body-wrapper" class="static_page item">
        <div class="pixel_featured_widget"><div class="HTML"><div class="widget-content"></div></div></div>
        <div id="Blog1"><div class="post-item"><div id="pixel-section-1"></div>
        <div class="post-body"><h2 id="Rīga &amp; travel">First section</h2><p>${'Test '.repeat(230)}</p>
        <h3>Second</h3><h2>Second</h2><div style="height:1400px"></div></div>
        <div class="pixel-left-tags"><a rel="tag">Travel &amp; Food</a></div>
        <div class="pixel-post-author"></div></div></div></div>`;
    runBrowser(body, helpers + reader + move + featured + `
      function check(ok, msg) { if (!ok) throw Error(msg); }
      try {
        var slot = document.createElement('div');
        slot.innerHTML = '<div id="ad-source"><button>Test ad</button></div><div id="ad-slot"></div>';
        document.body.appendChild(slot);
        var original = slot.querySelector('button');
        pixelMoveWidgetContent('#ad-slot', '#ad-source');
        check(slot.querySelector('button') === original && !slot.querySelector('#ad-source').firstChild, 'ad keeps node identity');
        var wrapper = document.querySelector('#body-wrapper');
        var article = document.querySelector('.post-body');
        pixelReadingTools();
        check(!document.querySelector('.pixel-reader'), 'static pages stay unchanged');
        wrapper.classList.remove('static_page');
        var originalPost = article.outerHTML;
        pixelReadingTools();
        check(!document.querySelector('.pixel-reader, .pixel-progress') && article.outerHTML === originalPost,
          'default articles retain the original typography, contents and layout');
        article.querySelector('p').dataset.pixelReader = 'true';
        pixelReadingTools();
        pixelReadingTools();
        var tools = document.querySelector('.pixel-reader');
        check(document.querySelectorAll('.pixel-reader').length === 1, 'one reader');
        check(tools.querySelector('span').textContent === '2 min read', 'reading time');
        tools.querySelector('summary').click();
        var links = tools.querySelectorAll('nav a');
        check(links.length === 3 && article.querySelector('h2').id === 'Rīga & travel', 'owner IDs');
        links.forEach(function (a) {
          check(document.getElementById(decodeURIComponent(a.hash.slice(1))).textContent === a.textContent, 'heading targets');
        });
        check(new Set(Array.from(links, a => a.hash)).size === 3, 'unique anchors');
        tools.querySelector('select').value = 'dark';
        tools.querySelector('select').onchange();
        check(getComputedStyle(article).backgroundColor === 'rgb(24, 24, 27)', 'dark theme');
        Object.defineProperty(navigator,'clipboard',{value:undefined});
        tools.querySelector('button').click();
        check(tools.querySelector('input').value === 'https://example.com/story','manual copy fallback');
        check(document.querySelector('.pixel-progress').hidden, 'progress starts hidden before article');
        var no_image = '', month_format = [, 'Jan'];
        var entries = ['story','next','next'].map(function(slug, i) {
          return {link:[{rel:'alternate', href:'https://example.com/'+slug+'?m=1'}],
            title:{$t:'Travel <b>'+i},published:{$t:'2026-01-02'},author:[{name:{$t:'Author'}}],
            category:i?[{term:'Travel & Food'}]:[],media$thumbnail:{url:'https://blogger.googleusercontent.com/img/s72-c/test.jpg'}};
        });
        var request;
        pixelFetchFeed = function(url, success) { request=url; success({feed:{entry:entries}}); };
        window.IntersectionObserver = undefined;
        pixelRelatedPosts();
        check(!request && !document.querySelector('.pixel-related'), 'related posts require separate opt-in');
        article.querySelector('p').dataset.pixelRelated = 'true';
        pixelRelatedPosts();
        check(request.endsWith('/-/Travel%20%26%20Food?alt=json&max-results=5'),'topic feed');
        check(document.querySelectorAll('.pixel-related a').length === 1 && !document.querySelector('.pixel-related b'), 'exclude self, duplicates and markup');
        for (var layout of ['default','columns']) {
          document.querySelector('.widget-content').innerHTML = '<span data-type="pixelfeatured" data-label="Travel" data-layout="'+layout+'"></span>';
          if (layout === 'default') document.querySelector('.widget-content span').removeAttribute('data-layout');
          initFeaturedGrid();
          var cover = document.querySelector('.pixel-hero img');
          check(cover.fetchPriority === 'high' && cover.srcset.includes('480w'), 'responsive hero');
          check(!document.querySelector('.pixel-hero .pixel-label'),'no empty label');
          check(document.querySelector('.pixel-secondary .pixel-label a').textContent === 'Travel & Food','label rendered');
          check(cover.offsetHeight >= 280 && cover.offsetWidth > 0, 'visible cover');
          check(document.documentElement.scrollWidth <= innerWidth, 'no horizontal overflow');
          if (layout === 'default') {
            var lead = document.querySelector('.pixel-hero').getBoundingClientRect();
            var secondary = document.querySelectorAll('.pixel-secondary');
            var first = secondary[0].getBoundingClientRect(), last = secondary[1].getBoundingClientRect();
            check(!document.querySelector('.pixel-columns'), 'classic layout by default');
            check(last.top >= first.bottom, 'stacked secondary stories');
            if (innerWidth > 768) {
              check(Math.abs(lead.width / first.width - 1.5) < .01, 'classic 60/40 grid');
              check(lead.height === 490 && lead.bottom === last.bottom, 'lead spans two stacked tiles');
            } else {
              check(first.top >= lead.bottom && lead.width === first.width, 'mobile story stack');
            }
          }
          if (layout === 'columns' && innerWidth > 768) check(Math.abs(cover.offsetWidth - document.querySelector('.pixel-secondary').offsetWidth) <= 1, 'equal columns');
        }
        document.body.dataset.result = 'passed';
      } catch (error) {
        var failure = document.createElement('pre');
        failure.id = 'failure';
        failure.textContent = error.message;
        document.body.appendChild(failure);
      }
    `, width);
  });
}

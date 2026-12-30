const createOverflowController = require( './createOverflowController.js' );
const createKeyboardNavigator = require( './createKeyboardNavigator.js' );
const createFindReveal = require( './createFindReveal.js' );
const createVisibilityObserver = require( './createVisibilityObserver.js' );
const createPanelTransition = require( './createPanelTransition.js' );
const createPanelAligner = require( './createPanelAligner.js' );
const createTabIndicator = require( './createTabIndicator.js' );
const createViewTransitionWrapper = require( './createViewTransitionWrapper.js' );
const defaultLoadTransclusion = require( './loadTransclusion.js' );
const {
	getElementSize, panelAtScrollOffset, setAttributes, stepInLockstep
} = require( './domHelpers.js' );

/**
 * Per-element orchestrator. Composes the unit factories and owns the
 * active-tab/active-panel state. Dispatches `tabber:tabchange`.
 *
 * What caused an activation. Travels on `tabber:tabchange` as `detail.source`,
 * so it is public API wiki gadgets can filter on. `find` can arrive in bursts —
 * see domHelpers.isBurstSource().
 *
 * @typedef {'init'|'user-click'|'user-keyboard'|'hash'|'find'|
 *   'programmatic'} ActivationSource
 *
 * @typedef {Object} CreateTabberOpts
 * @property {HTMLElement} element
 * @property {Object} registry — exposes observeResize, unobserveResize, get
 * @property {Object} deps
 * @property {Object} deps.config
 * @property {Object} deps.mw
 * @property {Window} [deps.window]
 * @property {Document} [deps.document]
 * @property {Function} [deps.IntersectionObserver]
 * @property {Function} [deps.requestAnimationFrame]
 * @property {Function} [deps.setTimeout]
 * @property {Function} [deps.loadTransclusion]
 */

/**
 * @param {CreateTabberOpts} opts
 * @return {Object}
 */
function createTabber( opts ) {
	const element = opts.element;
	const registry = opts.registry;
	const deps = opts.deps || {};
	const config = deps.config;
	const mwApi = deps.mw;
	const win = deps.window || window;
	const doc = deps.document || document;
	const IO = deps.IntersectionObserver || window.IntersectionObserver;
	const raf = deps.requestAnimationFrame ||
		window.requestAnimationFrame.bind( window );
	const setTimeoutFn = deps.setTimeout || window.setTimeout.bind( window );
	const transclude = deps.loadTransclusion || defaultLoadTransclusion;

	const animationsEnabled =
		!win.matchMedia( '(prefers-reduced-motion: reduce)' ).matches &&
		config.enableAnimation;
	const isPointerDevice = win.matchMedia( '(hover: hover)' ).matches;

	// Query DOM
	const header = element.querySelector( ':scope > .tabber__header' );
	const tablist = header.querySelector( ':scope > .tabber__tabs' );
	const tabs = tablist.querySelectorAll( ':scope > .tabber__tab' );
	const section = element.querySelector( ':scope > .tabber__section' );
	const panels = section.querySelectorAll( ':scope > .tabber__panel' );

	const tablistStyle = win.getComputedStyle( tablist );
	const rtl = tablistStyle.direction === 'rtl';
	header.classList.toggle( 'tabber__header--rtl', rtl );
	const arrowWidth =
		parseFloat( tablistStyle.getPropertyValue( '--tabber-arrow-width' ) ) || 0;

	// Build maps
	const panelToTabMap = new WeakMap();
	const panelIdToPanelMap = new Map();
	for ( const panel of panels ) {
		const tab = tablist.querySelector(
			`:scope > .tabber__tab[aria-controls="${ CSS.escape( panel.id ) }"]`
		);
		if ( tab ) {
			panelToTabMap.set( panel, tab );
		}
		panelIdToPanelMap.set( panel.id, panel );
	}

	let activeTab = null;
	let activePanel = null;

	// units is a mutable container so overflow and findReveal can be assigned
	// after construction while remaining referenceable from activate/setActivePanel,
	// which are declared as hoisted function declarations and are only *called*
	// after the units are assigned.
	const units = {};
	const isWrap = element.classList.contains( 'tabber--wrap' );
	units.tabIndicator = createTabIndicator( { tablist, document: doc, enabled: !isWrap } );
	units.panelTransition = createPanelTransition( { document: doc } );
	units.panelAligner = createPanelAligner( { section, IntersectionObserver: IO } );
	units.vt = createViewTransitionWrapper( { section, document: doc } );
	units.findReveal = createFindReveal( {
		section, panels, document: doc,
		onReveal: ( panel ) => {
			const tab = panelToTabMap.get( panel );
			if ( tab ) {
				activate( tab, { source: 'find' } );
			}
		}
	} );

	// Showing a panel, split into read-only and write-only steps so that init
	// can batch each step across tabbers.

	/**
	 * Writes. Reveal before measuring: a panel still carrying
	 * `hidden="until-found"` skips its contents and measures zero height.
	 *
	 * @param {HTMLElement} panel
	 */
	function showPanel( panel ) {
		units.findReveal.sync( panel );
		if ( panel.querySelector( '.tabber__transclusion' ) ) {
			transclude( {
				panel,
				api: new mwApi.Api(),
				log: mwApi.log,
				cdnMaxAge: config.cdnMaxAge,
				messageBox: mwApi.util.messageBox,
				escape: mwApi.html.escape,
				// eslint-disable-next-line no-jquery/no-jquery-constructor, no-undef
				onContentReplaced: ( p ) => mwApi.hook( 'wikipage.content' ).fire( $( p ) )
			} );
		}
	}

	/**
	 * Reads.
	 *
	 * @param {HTMLElement} panel
	 * @return {{clippedScrollTop: number, height: number}}
	 */
	function measurePanel( panel ) {
		return {
			clippedScrollTop: section.scrollTop,
			height: getElementSize( panel, 'height' )
		};
	}

	/**
	 * Writes.
	 *
	 * @param {{height: number}} metrics
	 */
	function sizeSection( metrics ) {
		section.style.height = metrics.height + 'px';
	}

	/**
	 * Scroll writes. They flush pending layout, so run them after other writes.
	 *
	 * @param {HTMLElement} panel
	 * @param {{clippedScrollTop: number}} metrics
	 */
	function scrollSection( panel, metrics ) {
		// A non-zero scrollTop means something outside this module scrolled the
		// section's own box to reveal clipped content — an in-panel anchor jump,
		// or a pre-init reveal. The section rests at scrollTop 0, so move that
		// offset to the page scroll to hold the content in place. Reset it
		// explicitly; resizing the section does not reliably clamp it away.
		if ( metrics.clippedScrollTop ) {
			section.scrollTop = 0;
			win.scrollBy( { top: metrics.clippedScrollTop, behavior: 'instant' } );
		}
		// Also restores the offset lost when a tabber is detached and put back.
		section.scrollLeft = panel.offsetLeft;
	}

	function setActivePanel( panel ) {
		if ( !panel ) {
			return;
		}
		showPanel( panel );
		const metrics = measurePanel( panel );
		sizeSection( metrics );
		scrollSection( panel, metrics );
	}

	/**
	 * Writes. Select a tab and track its panel.
	 *
	 * @param {HTMLElement} tab
	 * @return {string} id of the panel the tab controls
	 */
	function selectTab( tab ) {
		if ( activeTab ) {
			activeTab.setAttribute( 'tabindex', '-1' );
			activeTab.setAttribute( 'aria-selected', 'false' );
		}
		tab.setAttribute( 'tabindex', '0' );
		tab.setAttribute( 'aria-selected', 'true' );
		activeTab = tab;

		const panelId = tab.getAttribute( 'aria-controls' );
		const newActivePanel = panelIdToPanelMap.get( panelId );
		if ( activePanel && activePanel !== newActivePanel ) {
			registry.unobserveResize( activePanel );
			activePanel.setAttribute( 'tabindex', '-1' );
		}
		activePanel = newActivePanel;
		units.panelAligner.track( activePanel || null );
		if ( activePanel ) {
			activePanel.setAttribute( 'tabindex', '0' );
			registry.observeResize( activePanel );
		}
		return panelId;
	}

	/**
	 * @param {string} panelId
	 * @param {ActivationSource} [source]
	 */
	function dispatchTabChange( panelId, source ) {
		element.dispatchEvent( new CustomEvent( 'tabber:tabchange', {
			bubbles: true, composed: true,
			detail: { panelId, source: source || 'programmatic' }
		} ) );
	}

	function performActivation( tab, options ) {
		const panelId = selectTab( tab );
		units.tabIndicator.update( tab );
		units.overflow.scrollTabIntoView( tab );
		dispatchTabChange( panelId, options.source );
		setActivePanel( activePanel );
	}

	function activate( tab, options = {} ) {
		if ( !tab || activeTab === tab ) {
			return;
		}

		const previousActivePanel = activePanel;
		const newPanel = panelIdToPanelMap.get( tab.getAttribute( 'aria-controls' ) );

		if ( units.vt.canUse( options.source, !!previousActivePanel ) ) {
			const direction = newPanel.offsetLeft > previousActivePanel.offsetLeft ?
				'forward' :
				'backward';
			units.vt.wrap( () => performActivation( tab, options ), direction );
			return;
		}

		performActivation( tab, options );
		units.panelTransition.trigger( newPanel, previousActivePanel, options.source );
	}

	// Compose units
	units.overflow = createOverflowController( {
		tablist, header, animationsEnabled, raf, enabled: !isWrap, rtl, arrowWidth
	} );
	const debouncedUpdateOverflow = mwApi.util.debounce(
		() => units.overflow.update(), 100
	);

	units.keyboard = createKeyboardNavigator( {
		tablist, tabs, rtl,
		onActivate: ( tab ) => activate( tab, { source: 'user-keyboard' } )
	} );

	// Listeners
	function onHeaderClick( e ) {
		const tab = e.target.closest( '.tabber__tab' );
		if ( tab ) {
			e.preventDefault();
			activate( tab, { source: 'user-click' } );
			return;
		}
		if ( isPointerDevice ) {
			if ( e.target.closest( '.tabber__header__prev' ) ) {
				units.overflow.scrollBy( -tablist.clientWidth / 2 );
			} else if ( e.target.closest( '.tabber__header__next' ) ) {
				units.overflow.scrollBy( tablist.clientWidth / 2 );
			}
		}
	}

	// In-panel anchor clicks scroll within a panel (e.g. a heading link inside
	// a tab's content). They are NOT tab activations: the tab itself is not
	// changing. We deliberately bypass activate() — no ARIA updates, no
	// tabber:tabchange dispatch, no overflow scroll-into-view. We only correct
	// the section's vertical scroll position, which the anchor-jump otherwise
	// disrupts. This matches the original Tabber.onSectionClick behavior.
	function onSectionClick( e ) {
		const anchor = e.target.closest( 'a[href^="#"]' );
		const panel = anchor ? anchor.closest( '.tabber__panel' ) : null;
		if ( !anchor || !panel ) {
			return;
		}
		// Ignore clicks from nested tabbers (#252)
		if ( anchor.closest( '.tabber__section' ) !== section ) {
			return;
		}
		// Only for a jump that stays inside this panel. A link to another panel is
		// a tab change the hash router handles; correcting here as well would size
		// the section to the wrong panel and transfer the scroll offset twice.
		const target = doc.getElementById( anchor.hash.slice( 1 ) );
		if ( target && panel.contains( target ) ) {
			setTimeoutFn( () => {
				setActivePanel( panel );
			}, 0 );
		}
	}

	function onTablistScroll() {
		debouncedUpdateOverflow();
	}

	function attachListeners() {
		header.addEventListener( 'click', onHeaderClick );
		section.addEventListener( 'click', onSectionClick );
		tablist.addEventListener( 'scroll', onTablistScroll );
	}

	function detachListeners() {
		header.removeEventListener( 'click', onHeaderClick );
		section.removeEventListener( 'click', onSectionClick );
		tablist.removeEventListener( 'scroll', onTablistScroll );
	}

	const visibility = createVisibilityObserver( {
		element,
		IntersectionObserver: IO,
		onShow: () => {
			attachListeners();
			registry.observeResize( tablist );
			if ( activePanel ) {
				registry.observeResize( activePanel );
			}
		},
		onHide: () => {
			detachListeners();
			registry.unobserveResize( tablist );
			if ( activePanel ) {
				registry.unobserveResize( activePanel );
			}
		}
	} );

	/**
	 * Bring the tabber live on `initialTab`. Each `yield` ends a phase that only
	 * reads layout or only writes it. The registry runs every tabber through a
	 * phase before starting the next, so a page pays for one layout per read
	 * phase rather than one per tabber.
	 *
	 * @param {HTMLElement|null} initialTab
	 * @yield {undefined}
	 */
	function* initPhases( initialTab ) {
		// Read any pre-init reveal before the class swap below drops the critical
		// CSS `height: 0` on non-first panels: giving them their real height
		// clamps an in-panel scroll offset back to 0. section.scrollLeft is
		// unaffected by height, so only the in-panel offset needs the early read.
		const revealedPanel = getRevealedPanel();
		const revealedTab = revealedPanel ? panelToTabMap.get( revealedPanel ) : null;
		const revealedOffset = revealedPanel ? revealedPanel.scrollTop : 0;
		yield;

		// Write. Construction leaves the DOM alone, so building every tabber
		// first flushes nothing. Mark live before the init event so a listener
		// that filters on tabber--live sees it in the right state.
		element.classList.remove( 'tabber--init' );
		element.classList.add( 'tabber--live' );
		for ( const tab of tabs ) {
			setAttributes( tab, { tabindex: '-1', 'aria-selected': 'false' } );
		}
		// Only the active panel is in the tab order; focusing a clipped panel
		// scrolls the section to it.
		for ( const panel of panels ) {
			panel.setAttribute( 'tabindex', '-1' );
		}
		units.tabIndicator.attach();
		if ( initialTab ) {
			// Before measuring, like any activation, so the section fits whatever
			// a listener adds to the panel.
			dispatchTabChange( selectTab( initialTab ), 'init' );
		}
		if ( activePanel ) {
			showPanel( activePanel );
		}
		yield;

		// Read. From activeTab, which an init listener may have changed.
		const overflowMetrics = units.overflow.getMetrics( activeTab );
		const indicatorMetrics = units.tabIndicator.measure( activeTab );
		const panelMetrics = activePanel ? measurePanel( activePanel ) : null;
		yield;

		// Write.
		units.overflow.update( overflowMetrics );
		units.tabIndicator.apply( indicatorMetrics );
		if ( panelMetrics ) {
			sizeSection( panelMetrics );
		}
		yield;

		// Scroll. Only the first scroll write on the page flushes layout.
		if ( activeTab ) {
			units.overflow.scrollTabIntoView( activeTab, overflowMetrics );
		}
		if ( panelMetrics ) {
			scrollSection( activePanel, panelMetrics );
		}
		if ( !revealedTab || revealedTab !== activeTab || !activePanel ) {
			return;
		}
		// The browser chose its page scroll against the pre-init layout. Now that
		// the panel has its real height, put the reveal back in view.
		if ( revealedOffset ) {
			// The match was reached by scrolling inside the panel; that offset has
			// just been clamped away, so hand it to the page scroll instead. This
			// is the only path that reaches a match deeper than one viewport.
			revealedPanel.scrollTop = 0;
			win.scrollBy( { top: revealedOffset, behavior: 'instant' } );
		} else {
			// No in-panel offset to transfer, so re-show the panel itself. The
			// exact match position within it is not exposed to script.
			activePanel.scrollIntoView( { block: 'nearest' } );
		}
	}

	/**
	 * Bring this tabber live on its own. scan() batches initPhases() instead.
	 *
	 * @param {HTMLElement|null} initialTab
	 */
	function init( initialTab ) {
		stepInLockstep( [ initPhases( initialTab ) ] );
	}

	/**
	 * Follow a ResizeObserver entry for the tablist or the active panel, phased
	 * like initPhases() so that the registry can batch a callback's entries.
	 *
	 * @param {Element} target
	 * @yield {undefined}
	 */
	function* resizePhases( target ) {
		const isTablist = target === tablist;
		const isPanel = target === activePanel;

		// Write. Normally a no-op: the panel is already shown.
		if ( isPanel ) {
			showPanel( target );
		}
		yield;

		// Read.
		const overflowMetrics = isTablist ? units.overflow.getMetrics() : null;
		const indicatorMetrics = isTablist ? units.tabIndicator.measure( activeTab ) : null;
		const panelMetrics = isPanel ? measurePanel( target ) : null;
		yield;

		// Write.
		if ( isTablist ) {
			units.overflow.update( overflowMetrics );
			units.tabIndicator.apply( indicatorMetrics );
		}
		if ( panelMetrics ) {
			sizeSection( panelMetrics );
		}
		yield;

		// Scroll.
		if ( panelMetrics ) {
			scrollSection( target, panelMetrics );
		}
	}

	/**
	 * Follow one resize on its own. The registry batches resizePhases() instead.
	 *
	 * @param {Element} target
	 */
	function handleResize( target ) {
		stepInLockstep( [ resizePhases( target ) ] );
	}

	function getDefaultTab() {
		const panel = section.querySelector( ':scope > .tabber__panel--default' );
		return ( panel && panelToTabMap.get( panel ) ) || tablist.firstElementChild;
	}

	/**
	 * The panel the browser has already scrolled to before init() runs — via a
	 * `#:~:text=` directive or a find-in-page match landing during load — or null
	 * if the section is still at rest. init() adopts it so it does not scroll
	 * back to the default panel and discard the reveal.
	 *
	 * Only meaningful before init(); afterwards the section rests on the active
	 * panel, so it just returns that.
	 *
	 * @return {HTMLElement|null}
	 */
	function getRevealedPanel() {
		// The browser reveals along whichever axis it can. A sideways section
		// scroll lands on a panel directly.
		if ( section.scrollLeft ) {
			const panel = panelAtScrollOffset( section, panels );
			if ( panel ) {
				return panel;
			}
		}
		// Otherwise it scrolled within a panel, leaving the section at 0 — the
		// signal Firefox gives, and the only one for a match below the viewport.
		for ( const panel of panels ) {
			if ( panel.scrollTop ) {
				return panel;
			}
		}
		return null;
	}

	function getRevealedTab() {
		const panel = getRevealedPanel();
		if ( !panel ) {
			return null;
		}
		return panelToTabMap.get( panel ) || null;
	}

	function getTabForPanel( panel ) {
		return panelToTabMap.get( panel );
	}

	function hasPanel( panel ) {
		return panelToTabMap.has( panel );
	}

	return {
		init,
		initPhases,
		activate,
		getActiveTab: () => activeTab,
		getActivePanel: () => activePanel,
		getDefaultTab,
		getRevealedTab,
		getTabForPanel,
		hasPanel,
		handleResize,
		resizePhases,
		destroy() {
			visibility.destroy();
			units.findReveal.destroy();
			units.panelAligner.destroy();
			units.overflow.destroy();
			units.keyboard.destroy();
			units.tabIndicator.destroy();
			detachListeners();
			registry.unobserveResize( tablist );
			if ( activePanel ) {
				registry.unobserveResize( activePanel );
			}
			registry.unregister( element );
		}
	};
}

module.exports = createTabber;

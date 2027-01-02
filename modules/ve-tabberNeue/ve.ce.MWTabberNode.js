/**
 * ContentEditable MediaWiki Tabber node.
 *
 * @class
 * @extends ve.ce.MWBlockExtensionNode
 *
 * @constructor
 * @param {ve.dm.MWTabberNode} model Model to observe
 * @param {Object} [config] Configuration options
 */
ve.ce.MWTabberNode = function VeCeMWTabberNode() {
	// Parent constructor
	ve.ce.MWTabberNode.super.apply( this, arguments );

	this.renderHeader = OO.ui.debounce( this.renderHeader.bind( this ), 300 );

	// DOM changes
	this.$element.addClass( 've-ce-mwTabberNode' );
};

/* Inheritance */

OO.inheritClass( ve.ce.MWTabberNode, ve.ce.MWBlockExtensionNode );

/* Static Properties */

ve.ce.MWTabberNode.static.name = 'mwTabber';

ve.ce.MWTabberNode.static.tagName = 'div';

ve.ce.MWTabberNode.static.primaryCommandName = 'mwTabber';

ve.ce.MWTabberNode.static.lastHeader = null;

/* Methods */
/**
 * @inheritdoc
 */
ve.ce.MWTabberNode.prototype.onSetup = function () {
	// Parent method
	ve.ce.MWTabberNode.super.prototype.onSetup.call( this );

	if ( this.model.findParent( ve.dm.MWTabberTabNode ) ) {
		mw.notify( ve.msg( 'tabberneue-visualeditor-wikitext-in-tab' ), { tag: 'tabberneue', type: 'warn' } );
	}

	const tabber = this.$element[ 0 ];
	const needsInit = tabber.classList.contains( 'tabber--init' );
	const isNewHeader = tabber.firstElementChild !== ve.ce.MWTabberNode.static.lastHeader;

	// Do not render header if it is already rendered
	if ( needsInit && isNewHeader
	) {
		this.renderHeader( tabber );
	}
};

/**
 * HACK: Render a simple static tab header for preview
 *
 * Since it is only for preview it does not have to be fancy,
 * just having the right HTML and CSS will be sufficient
 *
 * @param {HTMLElement} tabber
 */
ve.ce.MWTabberNode.prototype.renderHeader = function ( tabber ) {
	[ tabber, ...tabber.querySelectorAll( '.tabber' ) ].forEach( ( element ) => {
		const tabs = element.querySelectorAll( ':scope > .tabber__header > .tabber__tabs > .tabber__tab' );
		const panels = element.querySelectorAll( ':scope > .tabber__section > .tabber__panel' );
		const defaultIndex = Array.from( panels ).findIndex(
			( panel ) => panel.classList.contains( 'tabber__panel--default' )
		);
		// Without a marked panel, the first tab is open.
		const openTab = tabs[ Math.max( 0, defaultIndex ) ];
		if ( openTab ) {
			openTab.setAttribute( 'aria-selected', 'true' );
		}
	} );

	this.constructor.static.lastHeader = tabber.firstElementChild;
};

/* Registration */

ve.ce.nodeFactory.register( ve.ce.MWTabberNode );

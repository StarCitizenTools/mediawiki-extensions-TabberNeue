/**
 * Base class for the nodes that show a tabber as the server rendered it.
 *
 * @class
 * @abstract
 * @extends ve.ce.MWBlockExtensionNode
 *
 * @constructor
 * @param {ve.dm.MWBlockExtensionNode} model Model to observe
 * @param {Object} [config] Configuration options
 */
ve.ce.MWTabberBaseNode = function VeCeMWTabberBaseNode() {
	// Parent constructor
	ve.ce.MWTabberBaseNode.super.apply( this, arguments );

	this.renderHeader = OO.ui.debounce( this.renderHeader.bind( this ), 300 );
};

/* Inheritance */

OO.inheritClass( ve.ce.MWTabberBaseNode, ve.ce.MWBlockExtensionNode );

/* Static Properties */

ve.ce.MWTabberBaseNode.static.tagName = 'div';

/* Methods */

/**
 * @inheritdoc
 */
ve.ce.MWTabberBaseNode.prototype.onSetup = function () {
	// Parent method
	ve.ce.MWTabberBaseNode.super.prototype.onSetup.call( this );

	const tabber = this.$element[ 0 ];
	if ( tabber.classList.contains( 'tabber--init' ) ) {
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
ve.ce.MWTabberBaseNode.prototype.renderHeader = function ( tabber ) {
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
};

/**
 * VisualEditor ContentEditable MWTabberEditableNode class.
 *
 * Shows one tab at a time. Which one is not part of the document, so switching
 * tabs is not an edit.
 *
 * @class
 * @extends ve.ce.BranchNode
 * @mixes ve.ce.FocusableNode
 *
 * @constructor
 * @param {ve.dm.MWTabberEditableNode} model
 * @param {Object} [config]
 */
ve.ce.MWTabberEditableNode = function VeCeMWTabberEditableNode() {
	// Parent constructor
	ve.ce.MWTabberEditableNode.super.apply( this, arguments );

	this.openTab = this.children.find( ( tab ) => tab.getModel().getAttribute( 'isDefault' ) ) || this.children[ 0 ];

	this.$tabs = $( '<nav>' )
		.addClass( 'tabber__tabs' )
		.attr( 'role', 'tablist' )
		.on( 'mousedown', '.tabber__tab', this.onTabMouseDown.bind( this ) )
		.on( 'keydown', '.tabber__tab', this.onTabKeyDown.bind( this ) );

	// Selects the tabber as a whole, which shows the button for its dialog. Not
	// the tabs, because VisualEditor puts a layer over what can be selected.
	this.$handle = new OO.ui.IconWidget( {
		icon: 'ellipsis',
		title: OO.ui.deferMsg( 'tabberneue-visualeditor-mwtabberdialog-title' ),
		classes: [ 've-ce-mwTabberEditableNode-handle' ]
	} ).$element;

	// Mixin constructor
	ve.ce.FocusableNode.call( this, this.$handle );

	// DOM changes
	this.$element
		// The script for readers would set up the tabs
		.removeClass( 'tabber--init' )
		.addClass( 'tabber ve-ce-mwTabberEditableNode' )
		.prop( 'contentEditable', 'false' )
		.prepend( $( '<header>' )
			.addClass( 'tabber__header' )
			.prop( 'contentEditable', 'false' )
			.append( this.$tabs, this.$handle )
		);

	// The page does not have these yet if this is its first tabber
	mw.loader.load( 'ext.tabberNeue.init.styles' );

	// Events
	this.model.connect( this, { splice: 'queueRender' } );

	this.renderTabs();
};

/* Inheritance */

OO.inheritClass( ve.ce.MWTabberEditableNode, ve.ce.BranchNode );

OO.mixinClass( ve.ce.MWTabberEditableNode, ve.ce.FocusableNode );

/* Static Properties */

ve.ce.MWTabberEditableNode.static.name = 'mwTabberEditable';

ve.ce.MWTabberEditableNode.static.tagName = 'div';

ve.ce.MWTabberEditableNode.static.primaryCommandName = 'mwTabber';

/* Methods */

/**
 * Tabs are added and removed one by one, so this waits for the last of them.
 */
ve.ce.MWTabberEditableNode.prototype.queueRender = function () {
	if ( !this.isRenderQueued ) {
		this.isRenderQueued = true;
		Promise.resolve().then( () => {
			this.isRenderQueued = false;
			this.renderTabs();
		} );
	}
};

/**
 * Show the labels, and the content of the open tab.
 */
ve.ce.MWTabberEditableNode.prototype.renderTabs = function () {
	if ( !this.children.includes( this.openTab ) ) {
		this.openTab = this.children[ 0 ];
	}
	this.$tabs.empty().append( this.children.map( ( tab ) => $( '<a>' )
		.addClass( 'tabber__tab' )
		.attr( { role: 'tab', tabindex: 0, 'aria-selected': String( tab === this.openTab ) } )
		.text( tab.getModel().getAttribute( 'label' ) )
	) );
	this.children.forEach( ( tab ) => {
		tab.$element.toggleClass( 've-ce-mwTabberTabNode-hidden', tab !== this.openTab );
	} );
};

/**
 * @param {ve.ce.MWTabberTabNode} tab
 */
ve.ce.MWTabberEditableNode.prototype.open = function ( tab ) {
	if ( this.openTab !== tab ) {
		this.openTab = tab;
		this.renderTabs();
	}
};

/**
 * Open a tab, and move the selection into it. Otherwise, it could stay in a tab
 * that is hidden now, and the next edit would go there.
 *
 * @param {ve.ce.MWTabberTabNode} tab
 */
ve.ce.MWTabberEditableNode.prototype.enter = function ( tab ) {
	this.open( tab );

	const surface = this.getRoot().getSurface();
	surface.getModel().setSelection( tab.getModel().getContentSelection() );
	surface.focus();
};

/**
 * @param {jQuery.Event} e
 */
ve.ce.MWTabberEditableNode.prototype.onTabMouseDown = function ( e ) {
	if ( e.which !== OO.ui.MouseButtons.LEFT ) {
		return;
	}
	e.preventDefault();
	e.stopPropagation();
	this.enter( this.children[ $( e.currentTarget ).index() ] );
};

/**
 * @param {jQuery.Event} e
 */
ve.ce.MWTabberEditableNode.prototype.onTabKeyDown = function ( e ) {
	if ( e.which === OO.ui.Keys.ENTER || e.which === OO.ui.Keys.SPACE ) {
		e.preventDefault();
		e.stopPropagation();
		this.enter( this.children[ $( e.currentTarget ).index() ] );
	}
};

/* Registration */

ve.ce.nodeFactory.register( ve.ce.MWTabberEditableNode );

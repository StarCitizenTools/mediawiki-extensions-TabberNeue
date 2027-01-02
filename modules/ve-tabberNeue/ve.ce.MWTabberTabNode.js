/**
 * VisualEditor ContentEditable MWTabberTabNode class.
 *
 * @class
 * @extends ve.ce.BranchNode
 * @mixes ve.ce.ActiveNode
 *
 * @constructor
 * @param {ve.dm.MWTabberTabNode} model
 * @param {Object} [config]
 */
ve.ce.MWTabberTabNode = function VeCeMWTabberTabNode() {
	// Parent constructor
	ve.ce.MWTabberTabNode.super.apply( this, arguments );

	// Mixin constructor. Keeps the cursor in the tab.
	ve.ce.ActiveNode.call( this );

	// DOM changes
	this.$element.addClass( 'tabber__panel ve-ce-mwTabberTabNode' );

	// Events
	this.model.connect( this, { attributeChange: 'onAttributeChange' } );
};

/* Inheritance */

OO.inheritClass( ve.ce.MWTabberTabNode, ve.ce.BranchNode );

OO.mixinClass( ve.ce.MWTabberTabNode, ve.ce.ActiveNode );

/* Static Properties */

ve.ce.MWTabberTabNode.static.name = 'mwTabberTab';

ve.ce.MWTabberTabNode.static.tagName = 'div';

/* Methods */

ve.ce.MWTabberTabNode.prototype.onAttributeChange = function () {
	if ( this.parent ) {
		this.parent.queueRender();
	}
};

/**
 * Opens the tab when the cursor gets into it, like with undo or find and replace.
 *
 * @inheritdoc
 */
ve.ce.MWTabberTabNode.prototype.onActiveNodeSurfaceModelSelect = function ( selection ) {
	// Mixin method
	ve.ce.ActiveNode.prototype.onActiveNodeSurfaceModelSelect.call( this, selection );

	const range = selection.getCoveringRange();
	if ( range && this.parent && this.parent.openTab !== this && this.model.getRange().containsRange( range ) ) {
		this.parent.open( this );
		// The browser drops the focus with the tab that had it, and could not put
		// its cursor in this one while it was hidden
		const surface = this.getRoot().getSurface();
		setTimeout( () => surface.focus() );
	}
};

/**
 * VisualEditor ContentEditable MWTabberLockedNode class.
 *
 * @class
 * @extends ve.ce.LeafNode
 * @mixes ve.ce.FocusableNode
 *
 * @constructor
 * @param {ve.dm.MWTabberLockedNode} model
 * @param {Object} [config]
 */
ve.ce.MWTabberLockedNode = function VeCeMWTabberLockedNode() {
	// Parent constructor
	ve.ce.MWTabberLockedNode.super.apply( this, arguments );

	// Mixin constructor
	ve.ce.FocusableNode.call( this, this.$element, { classes: [ 've-ce-alienNode-highlights' ] } );

	// DOM changes
	this.$element.append( ve.copyDomElements( this.model.getOriginalDomElements(), document ) );
};

/* Inheritance */

OO.inheritClass( ve.ce.MWTabberLockedNode, ve.ce.LeafNode );

OO.mixinClass( ve.ce.MWTabberLockedNode, ve.ce.FocusableNode );

/* Static Properties */

ve.ce.MWTabberLockedNode.static.name = 'mwTabberLocked';

ve.ce.MWTabberLockedNode.static.tagName = 'div';

/* Static Methods */

ve.ce.MWTabberLockedNode.static.getDescription = () => ve.msg( 'tabberneue-visualeditor-locked' );

/* Registration */

ve.ce.nodeFactory.register( ve.ce.MWTabberTabNode );
ve.ce.nodeFactory.register( ve.ce.MWTabberLockedNode );

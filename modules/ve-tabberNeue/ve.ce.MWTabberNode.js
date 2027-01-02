/**
 * ContentEditable MediaWiki Tabber node.
 *
 * @class
 * @extends ve.ce.MWTabberBaseNode
 *
 * @constructor
 * @param {ve.dm.MWTabberNode} model Model to observe
 * @param {Object} [config] Configuration options
 */
ve.ce.MWTabberNode = function VeCeMWTabberNode() {
	// Parent constructor
	ve.ce.MWTabberNode.super.apply( this, arguments );

	// DOM changes
	this.$element.addClass( 've-ce-mwTabberNode' );
};

/* Inheritance */

OO.inheritClass( ve.ce.MWTabberNode, ve.ce.MWTabberBaseNode );

/* Static Properties */

ve.ce.MWTabberNode.static.name = 'mwTabber';

ve.ce.MWTabberNode.static.primaryCommandName = 'mwTabber';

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
};

/* Registration */

ve.ce.nodeFactory.register( ve.ce.MWTabberNode );

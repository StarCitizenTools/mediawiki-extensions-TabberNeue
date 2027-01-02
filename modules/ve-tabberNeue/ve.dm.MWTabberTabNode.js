/**
 * VisualEditor DataModel MWTabberTabNode class.
 *
 * One tab of a ve.dm.MWTabberEditableNode, which converts it from and to HTML.
 * Its label is an attribute, and its content are its children.
 *
 * @class
 * @extends ve.dm.BranchNode
 *
 * @constructor
 */
ve.dm.MWTabberTabNode = function VeDmMWTabberTabNode() {
	// Parent constructor
	ve.dm.MWTabberTabNode.super.apply( this, arguments );
};

/* Inheritance */

OO.inheritClass( ve.dm.MWTabberTabNode, ve.dm.BranchNode );

/* Static members */

ve.dm.MWTabberTabNode.static.name = 'mwTabberTab';

ve.dm.MWTabberTabNode.static.matchTagNames = [];

ve.dm.MWTabberTabNode.static.isUnwrappable = false;

ve.dm.MWTabberTabNode.static.defaultAttributes = { label: '' };

ve.dm.MWTabberTabNode.static.parentNodeTypes = [ 'mwTabberEditable', 'mwTabberSubtabs' ];

/* Static methods */

/**
 * The other attributes are not for users to see in the visual diff.
 *
 * @inheritdoc
 */
ve.dm.MWTabberTabNode.static.describeChange = function ( key, change ) {
	return key === 'label' ?
		ve.dm.MWTabberTabNode.super.static.describeChange.call( this, key, change ) :
		null;
};

/* Methods */

ve.dm.MWTabberTabNode.prototype.canHaveSlugBefore = () => false;

ve.dm.MWTabberTabNode.prototype.canHaveSlugAfter = () => false;

/**
 * VisualEditor content of a tab that can only be edited as wikitext, because
 * Parsoid would lose or repeat some of it.
 *
 * @class
 * @extends ve.dm.AlienNode
 *
 * @constructor
 */
ve.dm.MWTabberLockedNode = function VeDmMWTabberLockedNode() {
	// Parent constructor
	ve.dm.MWTabberLockedNode.super.apply( this, arguments );
};

/* Inheritance */

OO.inheritClass( ve.dm.MWTabberLockedNode, ve.dm.AlienNode );

/* Static members */

ve.dm.MWTabberLockedNode.static.name = 'mwTabberLocked';

ve.dm.MWTabberLockedNode.static.matchRdfaTypes = null;

ve.dm.MWTabberLockedNode.static.matchTagNames = [];

ve.dm.MWTabberLockedNode.static.parentNodeTypes = [ 'mwTabberTab' ];

/* Methods */

// Nothing can be added beside it
ve.dm.MWTabberLockedNode.prototype.canHaveSlugBefore = () => false;

ve.dm.MWTabberLockedNode.prototype.canHaveSlugAfter = () => false;

/* Registration */

// Headings, tables and others have a list of nodes that they can be pasted into.
// For any other, VisualEditor splits it up, and so would split the tabber.
Object.values( ve.dm.nodeFactory.registry ).forEach( ( { static: { suggestedParentNodeTypes: parents } } ) => {
	if ( parents && parents.includes( 'tableCell' ) && !parents.includes( 'mwTabberTab' ) ) {
		parents.push( 'mwTabberTab' );
	}
} );

ve.dm.modelRegistry.register( ve.dm.MWTabberTabNode );
ve.dm.modelRegistry.register( ve.dm.MWTabberLockedNode );

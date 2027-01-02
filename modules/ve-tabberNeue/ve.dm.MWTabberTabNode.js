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

ve.dm.MWTabberTabNode.static.parentNodeTypes = [ 'mwTabberEditable' ];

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
 * @return {ve.dm.Selection} Where to start editing the tab
 */
ve.dm.MWTabberTabNode.prototype.getContentSelection = function () {
	const doc = this.getDocument();
	const range = this.getRange();
	// Not getNearestCursorOffset(), which can be the "Insert paragraph" strip before a list
	const offset = doc.data.getNearestContentOffset( range.start, 1 );
	if ( !range.containsOffset( offset ) ) {
		const node = this.children.find( ( child ) => child.isFocusable() );
		return node ? new ve.dm.LinearSelection( node.getOuterRange() ) : new ve.dm.NullSelection();
	}
	let selection = new ve.dm.LinearSelection( new ve.Range( offset ) );
	// The cursor cannot be in tables and galleries, only these can be selected
	for ( let parent = doc.getBranchNodeFromOffset( offset ); parent !== this; parent = parent.getParent() ) {
		if ( parent instanceof ve.dm.TableNode ) {
			selection = new ve.dm.TableSelection( parent.getOuterRange(), 0, 0 );
		} else if ( parent.isFocusable() && !( parent instanceof ve.dm.MWTabberEditableNode ) ) {
			selection = new ve.dm.LinearSelection( parent.getOuterRange() );
		}
	}
	return selection;
};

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

/* Methods */

// Nothing can be added beside it in a tab
ve.dm.MWTabberLockedNode.prototype.canHaveSlugBefore = function () {
	return !( this.getParent() instanceof ve.dm.MWTabberTabNode ) &&
		ve.dm.MWTabberLockedNode.super.prototype.canHaveSlugBefore.call( this );
};

ve.dm.MWTabberLockedNode.prototype.canHaveSlugAfter = ve.dm.MWTabberLockedNode.prototype.canHaveSlugBefore;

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

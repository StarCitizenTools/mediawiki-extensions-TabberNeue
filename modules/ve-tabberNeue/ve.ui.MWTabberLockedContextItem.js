/**
 * Context item for the content of a tab that can only be edited as wikitext.
 *
 * @class
 * @extends ve.ui.LinearContextItem
 *
 * @constructor
 * @param {ve.ui.LinearContext} context Context the item is in
 * @param {ve.dm.Model} model Model the item is related to
 * @param {Object} [config]
 */
ve.ui.MWTabberLockedContextItem = function VeUiMWTabberLockedContextItem() {
	// Parent constructor
	ve.ui.MWTabberLockedContextItem.super.apply( this, arguments );
};

/* Inheritance */

OO.inheritClass( ve.ui.MWTabberLockedContextItem, ve.ui.LinearContextItem );

/* Static Properties */

ve.ui.MWTabberLockedContextItem.static.name = 'mwTabberLocked';

ve.ui.MWTabberLockedContextItem.static.icon = 'lock';

ve.ui.MWTabberLockedContextItem.static.editable = false;

ve.ui.MWTabberLockedContextItem.static.label = OO.ui.deferMsg( 'tabberneue-visualeditor-locked-title' );

ve.ui.MWTabberLockedContextItem.static.modelClasses = [ ve.dm.MWTabberLockedNode ];

/* Methods */

/**
 * @inheritdoc
 */
ve.ui.MWTabberLockedContextItem.prototype.getDescription = function () {
	return ve.msg( 'tabberneue-visualeditor-locked' );
};

/* Registration */

ve.ui.contextItemFactory.register( ve.ui.MWTabberLockedContextItem );

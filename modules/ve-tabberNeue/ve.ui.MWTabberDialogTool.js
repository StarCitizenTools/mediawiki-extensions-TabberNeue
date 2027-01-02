/**
 * VisualEditor UserInterface MWTabberDialogTool class.
 *
 * @class
 * @extends ve.ui.FragmentWindowTool
 * @constructor
 * @param {OO.ui.ToolGroup} toolGroup
 * @param {Object} [config] Configuration options
 */
ve.ui.MWTabberDialogTool = function VeUiMWTabberDialogTool() {
	ve.ui.MWTabberDialogTool.super.apply( this, arguments );
};

/* Inheritance */

OO.inheritClass( ve.ui.MWTabberDialogTool, ve.ui.FragmentWindowTool );

/* Static properties */

ve.ui.MWTabberDialogTool.static.name = 'mwTabber';

ve.ui.MWTabberDialogTool.static.group = 'object';

ve.ui.MWTabberDialogTool.static.icon = 'tabber';

ve.ui.MWTabberDialogTool.static.title =
	OO.ui.deferMsg( 'tabberneue-visualeditor-mwtabberdialog-title' );

ve.ui.MWTabberDialogTool.static.modelClasses = [ ve.dm.MWTabberNode, ve.dm.MWTabberEditableNode ];

ve.ui.MWTabberDialogTool.static.commandName = 'mwTabber';

/* Registration */

ve.ui.toolFactory.register( ve.ui.MWTabberDialogTool );

/* Commands */

/**
 * Opens the dialog for the selected tabber: the one with wikitext if its tabs
 * are not edited on the page, or if the page is edited as wikitext.
 *
 * @class
 * @extends ve.ui.Command
 * @constructor
 */
ve.ui.MWTabberCommand = function VeUiMWTabberCommand() {
	ve.ui.MWTabberCommand.super.call(
		this, 'mwTabber', 'window', 'open',
		{ args: [ 'mwTabberTabs' ], supportedSelections: [ 'linear' ] }
	);
};

OO.inheritClass( ve.ui.MWTabberCommand, ve.ui.Command );

/**
 * @inheritdoc
 */
ve.ui.MWTabberCommand.prototype.execute = function ( surface, args, source ) {
	const isWikitext = surface.getMode() === 'source' ||
		surface.getModel().getFragment().getSelectedNode() instanceof ve.dm.MWTabberNode;
	return ve.ui.MWTabberCommand.super.prototype.execute.call(
		this, surface, isWikitext ? [ 'mwTabber' ] : args, source
	);
};

ve.ui.commandRegistry.register( new ve.ui.MWTabberCommand() );

/*
ve.ui.sequenceRegistry.register(
	new ve.ui.Sequence( 'wikitextTabber', 'tabber', '<tabber', 6 )
);
*/

/* Only enable when the tool is more helpful
ve.ui.commandHelpRegistry.register( 'insert', 'mwTabber', {
	sequences: [ 'wikitextTabber' ],
	label: OO.ui.deferMsg( 'tabberneue-visualeditor-mwtabberdialog-title' )
} );
*/

/**
 * VisualEditor UserInterface MWTabberTranscludeDialog class.
 *
 * @class
 * @extends ve.ui.MWTabberBaseDialog
 *
 * @constructor
 * @param {Object} [config] Configuration options
 */
ve.ui.MWTabberTranscludeDialog = function VeUiMWTabberTranscludeDialog() {
	// Parent constructor
	ve.ui.MWTabberTranscludeDialog.super.apply( this, arguments );
};

/* Inheritance */

OO.inheritClass( ve.ui.MWTabberTranscludeDialog, ve.ui.MWTabberBaseDialog );

/* Static properties */

ve.ui.MWTabberTranscludeDialog.static.name = 'mwTabberTransclude';

ve.ui.MWTabberTranscludeDialog.static.dir = 'ltr';

ve.ui.MWTabberTranscludeDialog.static.title =
	OO.ui.deferMsg( 'tabberneue-visualeditor-mwtabbertranscludeinspector-title' );

ve.ui.MWTabberTranscludeDialog.static.modelClasses = [ ve.dm.MWTabberTranscludeNode ];

ve.ui.MWTabberTranscludeDialog.static.validatedInputs = [ 'label', 'page' ];

/* Methods */

/**
 * @inheritdoc
 */
ve.ui.MWTabberTranscludeDialog.prototype.createTabFields = function ( tabPanel, { page } ) {
	// Page name input with autocomplete
	tabPanel.inputs.page = new mw.widgets.TitleInputWidget( {
		$overlay: this.$overlay,
		placeholder: OO.ui.deferMsg( 'tabberneue-visualeditor-mwtabbertranscludeinspector-page-placeholder' ),
		value: page || '',
		validate: false,
		required: true,
		excludeCurrentPage: true,
		api: new mw.Api()
	} );

	return [ new OO.ui.FieldLayout( tabPanel.inputs.page, {
		label: OO.ui.deferMsg( 'tabberneue-visualeditor-mwtabbertranscludeinspector-page' ),
		align: 'top'
	} ) ];
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberTranscludeDialog.prototype.parseTabsFromWikitext = function ( wikitext ) {
	return wikitext.split( '\n' )
		.filter( ( line ) => line.includes( '|' ) )
		.map( ( line ) => {
			const [ page, ...label ] = line.split( '|' );
			return { label: label.join( '|' ).trim(), level: 0, page: page.trim() };
		} );
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberTranscludeDialog.prototype.convertTabsToWikitext = function ( tabs ) {
	return tabs
		.map( ( { label, page } ) => ( { label: label.trim(), page: page.trim() } ) )
		.filter( ( { label, page } ) => label && page )
		.map( ( { label, page } ) => page + '|' + label )
		.join( '\n' );
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberTranscludeDialog.prototype.getValidationErrorMessage = function ( { label, page } ) {
	if ( label.length && page.length ) {
		return OO.ui.msg(
			'tabberneue-visualeditor-mwtabbertranscludeinspector-error-empty-both',
			this.getTabNames( label ),
			this.getTabNames( page )
		);
	}
	return label.length ?
		OO.ui.msg(
			'tabberneue-visualeditor-mwtabberdialog-error-empty-label',
			this.getTabNames( label )
		) :
		OO.ui.msg(
			'tabberneue-visualeditor-mwtabbertranscludeinspector-error-empty-page',
			this.getTabNames( page )
		);
};

/* Registration */

ve.ui.windowFactory.register( ve.ui.MWTabberTranscludeDialog );

const examples = require( '../../fixtures/subtabs.json' );

const DIR = '../../../modules/ve-tabberNeue/';

describe( 've.ui.MWTabberDialog wikitext', () => {
	let Dialog;

	beforeAll( async () => {
		vi.stubGlobal( 'OO', {
			inheritClass: ( child ) => {
				child.static = {};
			},
			ui: { deferMsg: ( key ) => key }
		} );
		vi.stubGlobal( 've', {
			ui: { MWTabberBaseDialog: {}, windowFactory: { register: () => {} } },
			dm: {}
		} );
		await import( DIR + 've.ui.MWTabberTree.js' );
		await import( DIR + 've.ui.MWTabberDialog.js' );
		Dialog = ve.ui.MWTabberDialog;
	} );

	afterAll( () => {
		vi.unstubAllGlobals();
	} );

	function parse( wikitext ) {
		const dialog = Object.create( Dialog.prototype );
		dialog.constructor = Dialog;
		return dialog.parseTabsFromWikitext( wikitext );
	}

	function convert( tabs ) {
		const input = ( value ) => ( { getValue: () => value } );
		return Dialog.prototype.convertTabsToWikitext.call( {
			constructor: Dialog,
			tabPanels: tabs.map( ( { label, content, level } ) => ( {
				level, labelInput: input( label ), contentInput: input( content )
			} ) )
		} );
	}

	// TabSegmentSplitterTest checks the same examples in PHP
	it.each( examples )( 'finds the same tabs as PHP: $name', ( { wikitext, tabs } ) => {
		expect( parse( wikitext ) ).toEqual( tabs );
	} );

	it( 'writes the tabs it read back the same way', () => {
		const levels = Array.from( { length: 10 }, ( _, i ) => `|${ '-'.repeat( i + 1 ) }|L${ i } =\nx${ i }` );
		const wikitext = '\n' + [
			...levels,
			'|--|Skipped =\n|----|text',
			'|-|Empty =\n',
			'|--|Table =\n{|\n|---||\n| a\n|}'
		].join( '\n' ) + '\n';
		expect( convert( parse( wikitext ) ) ).toBe( wikitext );
	} );

	it.each( [ '|| (or)', ':| x', '--| x', '| a' ] )( 'keeps a subtab labelled %s', ( label ) => {
		const tabs = [
			{ label: 'A', content: 'a', level: 0 },
			{ label, content: 'b', level: 1 }
		];
		expect( parse( convert( tabs ) ) ).toEqual( tabs );
	} );

	it( 'keeps a tab without a label for the user to fix', () => {
		expect( parse( '|-|no label' ) ).toEqual( [ { label: '', content: 'no label', level: 0 } ] );
	} );

	describe( 'labels', () => {
		const input = ( value ) => ( {
			getValue: () => value,
			setValidation( validate ) {
				this.isValid = () => validate( value );
			}
		} );

		function isValid( label ) {
			vi.stubGlobal( 'OO', { ...OO, ui: {
				...OO.ui,
				MultilineTextInputWidget: function () {},
				FieldLayout: function () {}
			} } );
			const labelInput = input( label );
			const dialog = Object.create( Dialog.prototype );
			dialog.constructor = Dialog;
			dialog.createTabFields( { labelInput }, '' );
			return labelInput.isValid();
		}

		it.each( [
			'A', 'a | b', '|--|', 'a|-', '-|a', '<b>', 'a&#61;b'
		] )( 'takes %s, which stays one tab', ( label ) => {
			expect( isValid( label ) ).toBe( true );
			expect( parse( convert( [ { label, content: 'x', level: 0 } ] ) ) )
				.toEqual( [ { label, content: 'x', level: 0 } ] );
		} );

		it.each( [
			'', '  ', 'a=b', '=', 'a|-|b', '</tabber>', 'a</TABBER >', '<span class="x">a</span>'
		] )( 'refuses "%s"', ( label ) => {
			expect( isValid( label ) ).toBe( false );
		} );

		it( 'tells empty labels from labels with forbidden characters', () => {
			vi.stubGlobal( 'OO', { ...OO, ui: {
				...OO.ui,
				msg: ( key, names ) => `${ key.split( '-error-' )[ 1 ] }: ${ names }`
			} } );
			const dialog = {
				tabPanels: [ '', 'ok', 'a=b' ].map( ( label ) => ( { labelInput: input( label ) } ) ),
				getTabNames: ( indexes ) => indexes.join()
			};
			const message = ( invalidTabs ) => Dialog.prototype.getValidationErrorMessage
				.call( dialog, { invalidTabs } );
			expect( message( [ 0, 2 ] ) ).toBe( 'empty-label: 0 invalid-label: 2' );
			expect( message( [ 2 ] ) ).toBe( 'invalid-label: 2' );
		} );
	} );
} );

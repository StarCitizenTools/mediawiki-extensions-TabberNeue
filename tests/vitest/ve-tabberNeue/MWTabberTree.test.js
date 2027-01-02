const PATH = '../../../modules/ve-tabberNeue/ve.ui.MWTabberTree.js';

describe( 've.ui.MWTabberTree', () => {
	let Tree;

	beforeAll( async () => {
		vi.stubGlobal( 've', { ui: {} } );
		await import( PATH );
		Tree = ve.ui.MWTabberTree;
	} );

	afterAll( () => {
		vi.unstubAllGlobals();
	} );

	/**
	 * @param {string} text Tabs separated by spaces, with a dash for each level
	 * @return {Object[]}
	 */
	function parse( text ) {
		return text.split( ' ' ).map( ( word ) => {
			const name = word.replace( /^-+/, '' );
			return { name, level: word.length - name.length };
		} );
	}

	function format( items ) {
		return items.map( ( item ) => '-'.repeat( item.level ) + item.name ).join( ' ' );
	}

	/**
	 * @param {Object[]} items
	 * @return {Object.<string,string>} Name of the tab that each tab is in
	 */
	function getParents( items ) {
		const parents = {};
		const path = [];
		items.forEach( ( item ) => {
			path.length = item.level;
			parents[ item.name ] = item.level ? path[ item.level - 1 ] : '';
			path.push( item.name );
		} );
		return parents;
	}

	const TABS = 'A -A1 -A2 --A2a --A2b -A3 B -B1 C';

	it.each( [
		[ 'A2', 'up', 'A -A2 --A2a --A2b -A1 -A3 B -B1 C' ],
		[ 'A2', 'down', 'A -A1 -A3 -A2 --A2a --A2b B -B1 C' ],
		[ 'A2', 'indent', 'A -A1 --A2 ---A2a ---A2b -A3 B -B1 C' ],
		[ 'A2', 'outdent', 'A -A1 -A3 A2 -A2a -A2b B -B1 C' ],
		[ 'B', 'up', 'B -B1 A -A1 -A2 --A2a --A2b -A3 C' ],
		[ 'B', 'indent', 'A -A1 -A2 --A2a --A2b -A3 -B --B1 C' ],
		[ 'A', 'down', 'B -B1 A -A1 -A2 --A2a --A2b -A3 C' ],
		[ 'A2b', 'outdent', 'A -A1 -A2 --A2a -A2b -A3 B -B1 C' ]
	] )( 'moves %s %s with its subtabs', ( name, direction, expected ) => {
		const items = parse( TABS );
		const index = items.findIndex( ( item ) => item.name === name );
		const { to, level } = Tree.getMoves( items, index )[ direction ];
		Tree.move( items, index, to, level );
		expect( format( items ) ).toBe( expected );
	} );

	it.each( [
		[ 'A', { up: false, down: true, indent: false, outdent: false } ],
		[ 'A1', { up: false, down: true, indent: false, outdent: true } ],
		[ 'A3', { up: true, down: false, indent: true, outdent: true } ],
		[ 'C', { up: true, down: false, indent: true, outdent: false } ]
	] )( 'only offers the moves that %s can make', ( name, expected ) => {
		const items = parse( TABS );
		const moves = Tree.getMoves( items, items.findIndex( ( item ) => item.name === name ) );
		Object.keys( expected ).forEach( ( direction ) => {
			expect( !!moves[ direction ], direction ).toBe( expected[ direction ] );
		} );
	} );

	it( 'never nests deeper than the highest level, counting subtabs', () => {
		expect( Tree.getMoves( parse( 'A B -B1' ), 1, 1 ).indent ).toBeNull();
		expect( Tree.getMoves( parse( 'A B -B1' ), 1, 2 ).indent ).not.toBeNull();
		expect( Tree.getMoves( parse( 'A B' ), 1, 0 ).indent ).toBeNull();
		expect( Tree.getLevelRange( parse( 'A -A1 B -B1' ), 2, 2, 1 ) ).toEqual( { min: 0, max: 0 } );
	} );

	it( 'does not let a tab go inside itself', () => {
		expect( Tree.getLevelRange( parse( TABS ), 2, 3 ) ).toBeNull();
		expect( Tree.getLevelRange( parse( TABS ), 2, 4 ) ).toBeNull();
	} );

	it( 'keeps every other tab where it belongs, wherever a tab goes', () => {
		const original = parse( TABS );
		const parents = getParents( original );
		const check = ( from, to, level ) => {
			const items = parse( TABS );
			Tree.move( items, from, to, level );
			const ignoreMoved = { [ original[ from ].name ]: '' };
			expect( Object.assign( getParents( items ), ignoreMoved ), format( items ) )
				.toEqual( Object.assign( {}, parents, ignoreMoved ) );
			expect( items[ 0 ].level ).toBe( 0 );
		};
		original.forEach( ( item, from ) => {
			for ( let to = 0; to <= original.length; to++ ) {
				const range = Tree.getLevelRange( original, from, to );
				const { min, max } = range || { min: 0, max: -1 };
				for ( let level = min; level <= max; level++ ) {
					check( from, to, level );
				}
			}
		} );
	} );
} );

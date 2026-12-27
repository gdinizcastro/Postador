/* Quadro do Postador na edição do post: botões e atualização do andamento. */
( function ( $ ) {
	const box = document.getElementById( 'postador-box' );
	if ( ! box ) {
		return;
	}
	let polls = 0;
	let timer = null;

	function update( action ) {
		clearTimeout( timer );
		const data = $( box ).find( ':input[name]' ).serializeArray();
		data.push(
			{ name: 'action', value: 'postador_box' },
			{ name: 'do', value: action },
			{ name: 'post_id', value: box.dataset.post },
			{ name: '_ajax_nonce', value: box.dataset.nonce }
		);
		$( box ).find( 'button' ).prop( 'disabled', true );
		return $.post( window.ajaxurl, $.param( data ) )
			.done( function ( r ) {
				box.innerHTML = r.data;
				follow();
			} )
			.fail( function () {
				$( box ).find( 'button' ).prop( 'disabled', false );
				if ( action !== 'refresh' ) {
					$( box ).find( '.postador-fail' ).remove();
					$( '<p class="postador-note postador-bad postador-fail" role="alert">' ).text( window.postadorBox.error ).prependTo( box );
				}
			} );
	}

	// Enquanto está saindo, confere de tempos em tempos (cada vez mais espaçado).
	function follow() {
		clearTimeout( timer );
		if ( box.querySelector( '[data-poll]' ) && polls < 15 ) {
			polls++;
			timer = setTimeout( function () {
				update( 'refresh' );
			}, Math.min( 40, 4 + polls * 4 ) * 1000 );
		}
	}

	$( box ).on( 'click', '[data-postador]', function () {
		polls = 0;
		update( this.dataset.postador );
	} );
	$( box ).on( 'change', '[name="postador[when]"]', function () {
		$( box ).find( '[name="postador[at]"]' ).prop( 'hidden', this.value !== 'at' );
	} );

	// Editor de blocos: a página não recarrega ao salvar, então o quadro é atualizado depois que as escolhas foram gravadas.
	const editor = window.wp && window.wp.data && window.wp.data.select( 'core/edit-post' );
	if ( editor && editor.isSavingMetaBoxes ) {
		let saving = false;
		window.wp.data.subscribe( function () {
			// Imagem destacada escolhida e ainda não salva: o aviso de falta de imagem não vale mais.
			const post = window.wp.data.select( 'core/editor' );
			$( box ).find( '.postador-no-image' ).prop( 'hidden', !! post.getEditedPostAttribute( 'featured_media' ) );
			const now = editor.isSavingMetaBoxes();
			if ( saving && ! now ) {
				polls = 0;
				update( 'refresh' );
			}
			saving = now;
		} );
	}

	// Ao abrir a página com um envio já feito, busca a situação atual.
	if ( ! box.querySelector( '[name="postador_nonce"]' ) && box.querySelector( '[data-postador]' ) ) {
		update( 'refresh' );
	}
} )( window.jQuery );

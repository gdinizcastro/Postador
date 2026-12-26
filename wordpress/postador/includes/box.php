<?php
/**
 * Quadro "Postador" na tela de edição do post (editor de blocos e clássico).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action( 'add_meta_boxes', 'postador_add_box', 10, 2 );
add_action( 'save_post', 'postador_save_box', 20, 2 );
add_action( 'admin_enqueue_scripts', 'postador_box_assets' );
add_action( 'wp_ajax_postador_box', 'postador_ajax_box' );

function postador_add_box( $post_type, $post ) {
	if ( ! $post instanceof WP_Post || ! in_array( $post_type, postador_settings()['post_types'], true ) || ! postador_can( $post->ID ) ) {
		return;
	}
	add_meta_box(
		'postador',
		__( 'Postador: redes sociais', 'postador' ),
		static function ( $post ) {
			echo '<div id="postador-box" data-post="' . (int) $post->ID . '" data-nonce="' . esc_attr( wp_create_nonce( 'postador_box_' . $post->ID ) ) . '">';
			postador_box_html( $post );
			echo '</div>';
		},
		$post_type,
		'side',
		'default'
	);
}

function postador_box_assets( $hook ) {
	if ( ! in_array( $hook, array( 'post.php', 'post-new.php' ), true ) || ! in_array( get_current_screen()->post_type, postador_settings()['post_types'], true ) ) {
		return;
	}
	wp_enqueue_style( 'postador', plugins_url( 'assets/admin.css', POSTADOR_FILE ), array(), POSTADOR_VERSION );
	wp_enqueue_script( 'postador-box', plugins_url( 'assets/box.js', POSTADOR_FILE ), array( 'jquery' ), POSTADOR_VERSION, true );
	wp_localize_script( 'postador-box', 'postadorBox', array( 'error' => __( 'Não deu certo agora. Recarregue a página e tente de novo.', 'postador' ) ) );
}

function postador_status_label( $status ) {
	$labels = array(
		'scheduled'             => __( 'Agendado', 'postador' ),
		'pending'               => __( 'Aguardando', 'postador' ),
		'publishing'            => __( 'Publicando', 'postador' ),
		'published'             => __( 'Publicado', 'postador' ),
		'partial'               => __( 'Saiu em parte das redes', 'postador' ),
		'failed'                => __( 'Com erro', 'postador' ),
		'awaiting_confirmation' => __( 'Falta confirmar', 'postador' ),
	);
	return isset( $labels[ $status ] ) ? $labels[ $status ] : $status;
}

function postador_local_time( $iso ) {
	return wp_date( get_option( 'date_format' ) . ' ' . get_option( 'time_format' ), strtotime( $iso ) );
}

// $message: aviso do último clique (WP_Error ou null).
function postador_box_html( $post, $message = null ) {
	if ( is_wp_error( $message ) ) {
		echo '<p class="postador-note postador-bad" role="alert">' . esc_html( $message->get_error_message() ) . ( postador_is_plan_limit( $message->get_error_code() ) ? ' ' . postador_plans_link() : '' ) . '</p>'; // phpcs:ignore WordPress.Security.EscapeOutput -- link já escapado.
	}
	if ( ! postador_ready() ) {
		echo '<p>' . esc_html__( 'Conecte sua conta do Postador para enviar este post às redes.', 'postador' ) . '</p>';
		if ( current_user_can( 'manage_options' ) ) {
			echo '<p><a class="button" href="' . esc_url( admin_url( 'options-general.php?page=postador' ) ) . '">' . esc_html__( 'Conectar', 'postador' ) . '</a></p>';
		}
		return;
	}
	$job = postador_job( $post->ID );
	if ( $job && in_array( $job['state'], array( 'waiting', 'queued', 'sent' ), true ) ) {
		postador_box_progress( $job );
		return;
	}
	postador_box_form( $post, $job );
}

function postador_box_progress( $job ) {
	if ( 'sent' !== $job['state'] ) {
		echo '<p data-poll="1"><span class="spinner is-active postador-spin"></span>' . esc_html__( 'Enviando ao Postador…', 'postador' ) . '</p>';
		if ( ! empty( $job['error'] ) ) {
			echo '<p class="postador-note postador-bad">' . esc_html( $job['error'] ) . ' ' . esc_html__( 'Vamos tentar de novo sozinhos.', 'postador' ) . '</p>';
		}
		echo '<p><button type="button" class="button-link" data-postador="cancel">' . esc_html__( 'Cancelar o envio', 'postador' ) . '</button></p>';
		return;
	}
	$r       = $job['result'];
	$running = 'publishing' === $r['status'] || ( 'scheduled' === $r['status'] && strtotime( $r['scheduled_at'] ) <= time() + 30 );
	echo '<p' . ( $running ? ' data-poll="1"' : '' ) . '><strong>' . esc_html( postador_status_label( $running ? 'publishing' : $r['status'] ) ) . '</strong>';
	if ( 'scheduled' === $r['status'] && ! $running ) {
		/* translators: %s: data e hora. */
		echo ' ' . esc_html( sprintf( __( 'para %s', 'postador' ), postador_local_time( $r['scheduled_at'] ) ) );
	}
	echo '</p>';
	if ( 'pending' === $r['approval'] ) {
		echo '<p class="postador-note">' . esc_html__( 'Esperando a aprovação do cliente no Postador.', 'postador' ) . '</p>';
	}
	echo '<ul class="postador-list">';
	$failed = false;
	foreach ( $r['targets'] as $t ) {
		$failed = $failed || 'failed' === $t['status'];
		echo '<li class="postador-' . esc_attr( $t['status'] ) . '"><span>' . esc_html( postador_network_label( $t['network'] ) . ' · ' . $t['account'] ) . '</span> ';
		if ( ! empty( $t['url'] ) ) {
			echo '<a href="' . esc_url( $t['url'], array( 'https' ) ) . '" target="_blank" rel="noopener">' . esc_html__( 'Ver post', 'postador' ) . '</a>';
		} else {
			echo '<em>' . esc_html( postador_status_label( $t['status'] ) ) . '</em>';
		}
		if ( ! empty( $t['error'] ) ) {
			echo '<small>' . esc_html( $t['error'] ) . '</small>';
		}
		echo '</li>';
	}
	echo '</ul>';
	if ( ! empty( $r['confirm_url'] ) ) {
		echo '<p class="postador-note">' . esc_html__( 'O TikTok pede que você veja e confirme cada post.', 'postador' ) . ' <a href="' . esc_url( $r['confirm_url'], array( 'https', 'http' ) ) . '" target="_blank" rel="noopener">' . esc_html__( 'Confirmar agora', 'postador' ) . '</a></p>';
	}
	echo '<p class="postador-actions">';
	if ( $failed ) {
		echo '<button type="button" class="button" data-postador="retry">' . esc_html__( 'Tentar de novo', 'postador' ) . '</button> ';
	}
	if ( 'scheduled' === $r['status'] && ! $running ) {
		echo '<button type="button" class="button" data-postador="cancel">' . esc_html__( 'Cancelar agendamento', 'postador' ) . '</button> ';
	} elseif ( ! $running ) {
		echo '<button type="button" class="button-link" data-postador="again">' . esc_html__( 'Preparar novo envio', 'postador' ) . '</button> ';
	}
	echo '<a href="' . esc_url( POSTADOR_SITE . '/app/publicacoes' ) . '" target="_blank" rel="noopener">' . esc_html__( 'Abrir no Postador', 'postador' ) . '</a></p>';
}

function postador_box_form( $post, $job ) {
	$c         = postador_choices( $post->ID );
	$s         = postador_settings();
	$published = 'publish' === $post->post_status;
	$accounts  = postador_accounts();

	if ( $job && 'canceled' === $job['state'] ) {
		echo '<p class="postador-note">' . esc_html__( 'O envio anterior foi cancelado.', 'postador' ) . '</p>';
	}
	if ( $job && 'error' === $job['state'] ) {
		echo '<p class="postador-note postador-bad" role="alert">' . esc_html__( 'Não foi enviado:', 'postador' ) . ' ' . esc_html( $job['error'] ) . ( postador_is_plan_limit( $job['code'] ) ? ' ' . postador_plans_link() : '' ) . '</p>'; // phpcs:ignore WordPress.Security.EscapeOutput -- link já escapado.
	}
	if ( ! $accounts ) {
		echo '<p>' . esc_html__( 'A empresa escolhida ainda não tem redes conectadas.', 'postador' ) . ' <a href="' . esc_url( POSTADOR_SITE . '/app/contas' ) . '" target="_blank" rel="noopener">' . esc_html__( 'Conectar redes no Postador', 'postador' ) . '</a></p>';
		return;
	}

	wp_nonce_field( 'postador_save_' . $post->ID, 'postador_nonce', false );
	if ( ! $published ) {
		echo '<p><label><input type="checkbox" name="postador[enabled]" value="1"' . checked( $c['enabled'], true, false ) . '> <strong>' . esc_html__( 'Enviar às redes quando este post for publicado', 'postador' ) . '</strong></label></p>';
	} elseif ( $c['enabled'] ) {
		echo '<input type="hidden" name="postador[enabled]" value="1">';
	}

	echo '<fieldset><legend>' . esc_html__( 'Contas', 'postador' ) . '</legend><input type="hidden" name="postador[accounts][]" value="">';
	postador_account_checkboxes( $accounts, $c['accounts'], 'postador[accounts][]' );
	echo '</fieldset>';

	echo '<p><label for="postador-caption">' . esc_html__( 'Legenda', 'postador' ) . '</label>';
	echo '<textarea id="postador-caption" name="postador[caption]" rows="5" class="widefat" placeholder="' . esc_attr( $s['template'] ) . '">' . esc_textarea( $c['caption'] ) . '</textarea>';
	echo '<span class="description">' . esc_html__( 'Vazia, usa o modelo das configurações. Códigos: {titulo} {resumo} {link} {hashtags} {site}', 'postador' ) . '</span></p>';

	echo '<p><label for="postador-when">' . esc_html__( 'Quando sai nas redes', 'postador' ) . '</label>';
	echo '<select id="postador-when" name="postador[when]" class="widefat">';
	echo '<option value="publish">' . esc_html( $published ? __( 'Agora', 'postador' ) : postador_delay_label( (int) $s['delay'] ) ) . '</option>';
	echo '<option value="at"' . selected( $c['when'], 'at', false ) . '>' . esc_html__( 'Em uma data', 'postador' ) . '</option></select>';
	echo '<input type="datetime-local" name="postador[at]" class="widefat" aria-label="' . esc_attr__( 'Data e hora', 'postador' ) . '" value="' . esc_attr( $c['at'] ) . '"' . ( 'at' === $c['when'] ? '' : ' hidden' ) . '></p>';

	if ( ! postador_find_image( $post ) ) {
		echo '<p class="postador-note">' . esc_html__( 'As redes pedem uma imagem: defina a imagem destacada.', 'postador' ) . '</p>';
	}
	if ( $published ) {
		echo '<p><button type="button" class="button button-primary" data-postador="send">' . esc_html__( 'Enviar às redes', 'postador' ) . '</button></p>';
	}
}

function postador_account_checkboxes( $accounts, $selected, $name ) {
	foreach ( $accounts as $a ) {
		echo '<label class="postador-account"><input type="checkbox" name="' . esc_attr( $name ) . '" value="' . esc_attr( $a['id'] ) . '"' . checked( in_array( $a['id'], $selected, true ), true, false ) . '> '
			. esc_html( postador_network_label( $a['network'] ) . ' · ' . $a['name'] );
		if ( $a['needs_reconnect'] ) {
			echo ' <em class="postador-warn">' . esc_html__( '(reconecte no Postador)', 'postador' ) . '</em>';
		}
		echo '</label>';
	}
}

// Lê os campos do quadro, já conferidos pelo nonce, e salva as escolhas.
function postador_save_choices( $post_id, $raw ) {
	$raw = is_array( $raw ) ? $raw : array();
	$at  = isset( $raw['at'] ) && preg_match( '/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/', $raw['at'] ) ? $raw['at'] : '';
	update_post_meta(
		$post_id,
		'_postador',
		wp_slash(
			array(
				'enabled'  => ! empty( $raw['enabled'] ),
				'accounts' => postador_clean_ids( isset( $raw['accounts'] ) ? $raw['accounts'] : array() ),
				'caption'  => isset( $raw['caption'] ) ? trim( sanitize_textarea_field( $raw['caption'] ) ) : '',
				'when'     => $at && isset( $raw['when'] ) && 'at' === $raw['when'] ? 'at' : 'publish',
				'at'       => $at,
			)
		)
	);
}

function postador_clean_ids( $ids ) {
	return array_values( array_intersect( array_map( 'strval', array_filter( (array) $ids, 'is_scalar' ) ), wp_list_pluck( postador_accounts(), 'id' ) ) );
}

function postador_save_box( $post_id, $post ) {
	if ( ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) || wp_is_post_revision( $post_id ) || ! isset( $_POST['postador_nonce'], $_POST['post_ID'] ) || (int) $_POST['post_ID'] !== (int) $post_id ) {
		return;
	}
	if ( ! wp_verify_nonce( sanitize_key( $_POST['postador_nonce'] ), 'postador_save_' . $post_id ) || ! postador_can( $post_id ) ) {
		return;
	}
	postador_save_choices( $post_id, isset( $_POST['postador'] ) ? wp_unslash( $_POST['postador'] ) : array() ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- limpo campo a campo na função.
	postador_choices_saved( $post_id );
}

function postador_ajax_box() {
	$post_id = isset( $_POST['post_id'] ) ? (int) $_POST['post_id'] : 0;
	check_ajax_referer( 'postador_box_' . $post_id );
	if ( ! postador_can( $post_id ) ) {
		wp_send_json_error( null, 403 );
	}
	$do     = isset( $_POST['do'] ) ? sanitize_key( $_POST['do'] ) : 'refresh';
	$result = null;
	if ( 'send' === $do ) {
		$post = get_post( $post_id );
		if ( 'publish' === $post->post_status && postador_ready() ) {
			postador_save_choices( $post_id, isset( $_POST['postador'] ) ? wp_unslash( $_POST['postador'] ) : array() ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- limpo campo a campo na função.
			$job = postador_job( $post_id );
			// Outra aba já enviou: só mostra o andamento.
			if ( ! $job || in_array( $job['state'], array( 'error', 'canceled' ), true ) ) {
				postador_send_now( $post_id );
			}
		}
	} elseif ( 'cancel' === $do ) {
		$result = postador_cancel( $post_id );
	} elseif ( 'retry' === $do ) {
		$result = postador_retry_networks( $post_id );
	} elseif ( 'again' === $do ) {
		$job = postador_job( $post_id );
		if ( $job && 'sent' === $job['state'] && 'scheduled' !== $job['result']['status'] ) {
			postador_forget_job( $post_id );
		}
	} else {
		postador_sync( $post_id );
	}
	ob_start();
	postador_box_html( get_post( $post_id ), $result );
	wp_send_json_success( ob_get_clean() );
}

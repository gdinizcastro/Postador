<?php
/**
 * Envio às redes.
 *
 * Meta `_postador`: escolhas feitas no post (enviar ou não, contas, legenda, data).
 * Meta `_postador_job`: o envio. Estados:
 *   waiting  = o post acabou de sair no site; as escolhas ainda podem estar sendo salvas
 *   queued   = na fila, ou esperando para tentar de novo
 *   sent     = o Postador recebeu; `result` guarda a última resposta dele
 *   error    = não foi enviado (motivo em `error`)
 *   canceled = cancelado antes de sair nas redes
 *
 * O envio roda no WP-Cron, para publicar no site não ficar lento.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const POSTADOR_MAX_TRIES = 6;

function postador_can( $post_id ) {
	$post = get_post( $post_id );
	$type = $post ? get_post_type_object( $post->post_type ) : null;
	return $type && current_user_can( 'edit_post', $post_id ) && current_user_can( $type->cap->publish_posts );
}

// Escolhas do post, com os padrões das configurações no que não foi mexido.
function postador_choices( $post_id ) {
	$s     = postador_settings();
	$saved = get_post_meta( $post_id, '_postador', true );
	$c     = array_merge(
		array( 'enabled' => (bool) $s['auto'], 'accounts' => null, 'caption' => '', 'when' => 'publish', 'at' => '' ),
		is_array( $saved ) ? $saved : array()
	);
	$c['chosen'] = is_array( $saved );
	if ( ! is_array( $c['accounts'] ) ) {
		$c['accounts'] = $s['accounts'];
	}
	return $c;
}

function postador_job( $post_id ) {
	$job = get_post_meta( $post_id, '_postador_job', true );
	return is_array( $job ) ? $job : null;
}

function postador_save_job( $post_id, $job ) {
	$job['updated'] = time();
	// update_post_meta tira barras: wp_slash mantém o JSON do pedido intacto.
	update_post_meta( $post_id, '_postador_job', wp_slash( $job ) );
	return $job;
}

// Põe na fila daqui a $seconds. O WP-Cron ignora eventos iguais em 10 minutos, por isso limpa antes.
function postador_enqueue( $post_id, $job, $state, $seconds ) {
	$job['state'] = $state;
	$job['next']  = time() + $seconds;
	$job          = postador_save_job( $post_id, $job );
	wp_clear_scheduled_hook( 'postador_send', array( $post_id ) );
	wp_schedule_single_event( $job['next'], 'postador_send', array( $post_id ) );
	return $job;
}

function postador_forget_job( $post_id ) {
	wp_clear_scheduled_hook( 'postador_send', array( $post_id ) );
	delete_post_meta( $post_id, '_postador_job' );
}

add_action( 'transition_post_status', 'postador_on_status', 10, 3 );
add_action( 'postador_send', 'postador_run' );

function postador_on_status( $new, $old, $post ) {
	if ( $new === $old || wp_is_post_revision( $post ) ) {
		return;
	}
	$job = postador_job( $post->ID );
	if ( 'publish' === $new ) {
		if ( ! in_array( $post->post_type, postador_settings()['post_types'], true ) || ! postador_ready() || '' !== $post->post_password ) {
			return;
		}
		// Já foi enviado antes (voltou para rascunho e saiu de novo): não repete sozinho.
		if ( $job && 'canceled' !== $job['state'] ) {
			return;
		}
		$choices = postador_choices( $post->ID );
		if ( ! $choices['chosen'] ) {
			// Importações e posts com data antiga não são novidade: só vão se a pessoa pedir no post.
			if ( ( defined( 'WP_IMPORTING' ) && WP_IMPORTING ) || postador_published_at( $post ) < time() - DAY_IN_SECONDS ) {
				return;
			}
		}
		// O editor de blocos salva as escolhas num segundo pedido, logo depois de publicar.
		postador_enqueue( $post->ID, array(), 'waiting', 30 );
		return;
	}
	if ( 'publish' === $old && $job ) {
		// Saiu do ar no site: o que ainda não foi para as redes não vai mais.
		postador_cancel( $post->ID );
	}
}

// Chamado depois que as escolhas do post foram salvas.
function postador_choices_saved( $post_id ) {
	$job = postador_job( $post_id );
	if ( ! $job || 'waiting' !== $job['state'] ) {
		return;
	}
	if ( postador_choices( $post_id )['enabled'] ) {
		postador_enqueue( $post_id, $job, 'queued', 0 );
	} else {
		postador_forget_job( $post_id );
	}
}

// Cancela o que ainda não saiu. Devolve true, ou WP_Error se as redes já receberam.
function postador_cancel( $post_id ) {
	$job = postador_job( $post_id );
	if ( ! $job || 'canceled' === $job['state'] ) {
		return true;
	}
	if ( 'sent' !== $job['state'] ) {
		// Com um pedido já feito e sem resposta, o post pode existir no Postador: cancela lá também.
		if ( ! empty( $job['body'] ) ) {
			$r = postador_api_json( 'POST', '/posts', $job['body'], array( 'headers' => array( 'Idempotency-Key' => $job['idem'] ) ) );
			if ( ! is_wp_error( $r ) ) {
				postador_api( 'DELETE', '/posts/' . rawurlencode( $r['id'] ) );
			}
		}
		postador_forget_job( $post_id );
		return true;
	}
	if ( 'scheduled' !== $job['result']['status'] ) {
		return new WP_Error( 'too_late', __( 'This post is already on your networks. Delete it on each network if you need to.', 'postador-site-social-publisher' ) );
	}
	$r = postador_api( 'DELETE', '/posts/' . rawurlencode( $job['result']['id'] ) );
	if ( is_wp_error( $r ) && 'not_found' !== $r->get_error_code() ) {
		return $r;
	}
	$job['state'] = 'canceled';
	postador_save_job( $post_id, $job );
	return true;
}

// Trava para o WP-Cron e a tela não enviarem o mesmo post ao mesmo tempo.
function postador_lock( $post_id ) {
	global $wpdb;
	$name = 'postador_lock_' . $post_id;
	// phpcs:disable WordPress.DB.DirectDatabaseQuery -- a trava precisa ser atômica e sem cache.
	$wpdb->query( $wpdb->prepare( "DELETE FROM {$wpdb->options} WHERE option_name = %s AND option_value < %d", $name, time() - 5 * MINUTE_IN_SECONDS ) );
	return 1 === (int) $wpdb->query( $wpdb->prepare( "INSERT IGNORE INTO {$wpdb->options} (option_name, option_value, autoload) VALUES (%s, %d, 'no')", $name, time() ) );
	// phpcs:enable
}

function postador_unlock( $post_id ) {
	global $wpdb;
	$wpdb->delete( $wpdb->options, array( 'option_name' => 'postador_lock_' . $post_id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
}

function postador_run( $post_id ) {
	$post_id = (int) $post_id;
	if ( ! postador_lock( $post_id ) ) {
		return;
	}
	try {
		wp_cache_delete( $post_id, 'post_meta' );
		$job = postador_job( $post_id );
		if ( ! $job || ! in_array( $job['state'], array( 'waiting', 'queued' ), true ) ) {
			return;
		}
		$post = get_post( $post_id );
		if ( ! $post || 'publish' !== $post->post_status || ( 'waiting' === $job['state'] && ! postador_choices( $post_id )['enabled'] ) ) {
			postador_forget_job( $post_id );
			return;
		}
		$result = postador_send_job( $post, $job );
		if ( is_wp_error( $result ) ) {
			postador_failed( $post_id, $job, $result );
			return;
		}
		wp_clear_scheduled_hook( 'postador_send', array( $post_id ) );
		postador_save_job( $post_id, array( 'state' => 'sent', 'result' => postador_slim( $result ) ) );
	} finally {
		postador_unlock( $post_id );
	}
}

// Faz o pedido. O corpo e a Idempotency-Key ficam salvos antes do envio: se a conexão cair,
// a nova tentativa repete o mesmo pedido e o Postador não publica duas vezes.
function postador_send_job( $post, &$job ) {
	if ( empty( $job['body'] ) ) {
		$body = postador_build_body( $post );
		if ( is_wp_error( $body ) ) {
			return $body;
		}
		$job['body'] = wp_json_encode( $body );
		$job['idem'] = 'wp-' . wp_generate_uuid4();
		$job         = postador_save_job( $post->ID, $job );
	}
	return postador_api_json( 'POST', '/posts', $job['body'], array( 'timeout' => 45, 'headers' => array( 'Idempotency-Key' => $job['idem'] ) ) );
}

function postador_build_body( $post ) {
	$settings = postador_settings();
	$choices  = postador_choices( $post->ID );
	$stop     = array( 'status' => 0, 'retry' => false, 'wait' => 0 );
	$accounts = array_values( array_intersect( $choices['accounts'], wp_list_pluck( postador_accounts(), 'id' ) ) );
	if ( ! $accounts ) {
		return new WP_Error( 'no_accounts', __( 'Choose at least one account to receive the post.', 'postador-site-social-publisher' ), $stop );
	}
	$caption = postador_caption( $post, '' !== trim( $choices['caption'] ) ? $choices['caption'] : $settings['template'] );
	if ( '' === $caption ) {
		return new WP_Error( 'no_caption', __( 'The caption is empty.', 'postador-site-social-publisher' ), $stop );
	}
	$media_id = postador_upload_image( $post );
	if ( is_wp_error( $media_id ) ) {
		return $media_id;
	}
	$body     = array(
		'company_id'  => $settings['company_id'],
		'media_id'    => $media_id,
		'account_ids' => $accounts,
		'caption'     => $caption,
	);
	$captions = postador_captions_by_account( $post, $caption, $accounts );
	if ( $captions ) {
		$body['captions'] = $captions;
	}
	$at = postador_send_time( $post, $choices );
	if ( $at > time() + MINUTE_IN_SECONDS ) {
		$body['scheduled_at'] = gmdate( 'Y-m-d\TH:i:s\Z', $at );
	}
	return $body;
}

// Rascunho publicado por outro plugin pode ficar sem data em UTC: conta como agora.
function postador_published_at( $post ) {
	$at = strtotime( $post->post_date_gmt . ' UTC' );
	return $at > 0 ? $at : time();
}

// Quando sai nas redes (timestamp). Data que já passou = agora.
function postador_send_time( $post, $choices ) {
	if ( 'at' === $choices['when'] && $choices['at'] ) {
		$d = date_create_immutable_from_format( 'Y-m-d\TH:i', $choices['at'], wp_timezone() );
		return $d ? $d->getTimestamp() : time();
	}
	return postador_published_at( $post ) + MINUTE_IN_SECONDS * (int) postador_settings()['delay'];
}

function postador_failed( $post_id, $job, $error ) {
	$data         = (array) $error->get_error_data();
	$job['error'] = $error->get_error_message();
	$job['code']  = (string) $error->get_error_code();
	$job['tries'] = ( isset( $job['tries'] ) ? $job['tries'] : 0 ) + 1;
	if ( ! empty( $data['retry'] ) && $job['tries'] < POSTADOR_MAX_TRIES ) {
		// 1, 2, 4, 8 e 16 minutos, ou o tempo que o Postador pedir.
		postador_enqueue( $post_id, $job, 'queued', max( (int) $data['wait'], MINUTE_IN_SECONDS * pow( 2, $job['tries'] - 1 ) ) );
		return;
	}
	if ( empty( $data['retry'] ) ) {
		// Recusado: nada foi criado. A próxima tentativa monta o pedido de novo.
		unset( $job['body'], $job['idem'] );
	}
	$job['state'] = 'error';
	postador_save_job( $post_id, $job );
}

// Guarda só o que a tela mostra.
function postador_slim( $r ) {
	$targets = array();
	foreach ( (array) $r['targets'] as $t ) {
		$targets[] = array_intersect_key( $t, array_flip( array( 'account_id', 'network', 'account', 'status', 'url', 'error' ) ) );
	}
	return array(
		'id'           => (string) $r['id'],
		'status'       => (string) $r['status'],
		'approval'     => isset( $r['approval'] ) ? (string) $r['approval'] : 'none',
		'scheduled_at' => (string) $r['scheduled_at'],
		'confirm_url'  => isset( $r['confirm_url'] ) ? (string) $r['confirm_url'] : '',
		'targets'      => $targets,
	);
}

// Atualiza o andamento. Também envia o que ficou parado em sites onde o WP-Cron não roda.
function postador_sync( $post_id ) {
	$job = postador_job( $post_id );
	if ( ! $job ) {
		return null;
	}
	if ( in_array( $job['state'], array( 'waiting', 'queued' ), true ) && $job['next'] <= time() - 10 ) {
		postador_run( $post_id );
		return postador_job( $post_id );
	}
	if ( 'sent' === $job['state'] && 'published' !== $job['result']['status'] ) {
		$r = postador_api( 'GET', '/posts/' . rawurlencode( $job['result']['id'] ) );
		if ( ! is_wp_error( $r ) ) {
			$job['result'] = postador_slim( $r );
			postador_save_job( $post_id, $job );
		} elseif ( 'not_found' === $r->get_error_code() ) {
			$job['state'] = 'canceled'; // Apagado no painel do Postador.
			postador_save_job( $post_id, $job );
		}
	}
	return $job;
}

// Botão "Enviar agora": envia na hora, com as escolhas já salvas.
function postador_send_now( $post_id ) {
	$job = postador_job( $post_id );
	// Pedido sem resposta fica com o mesmo corpo, para não sair em dobro. Fora isso, começa do zero.
	$job = $job && 'error' === $job['state'] && ! empty( $job['body'] ) ? array( 'body' => $job['body'], 'idem' => $job['idem'] ) : array();
	postador_enqueue( $post_id, $job, 'queued', 0 );
	postador_run( $post_id );
}

function postador_retry_networks( $post_id ) {
	$job = postador_job( $post_id );
	if ( ! $job || 'sent' !== $job['state'] ) {
		return true;
	}
	$r = postador_api( 'POST', '/posts/' . rawurlencode( $job['result']['id'] ) . '/retry' );
	if ( is_wp_error( $r ) ) {
		return $r;
	}
	$job['result'] = postador_slim( $r );
	postador_save_job( $post_id, $job );
	return true;
}

<?php
/**
 * Configurações salvas e chamadas à API do Postador (https://postador.site/documentacao#api).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function postador_default_template() {
	return 0 === strpos( determine_locale(), 'pt' )
		? "{titulo}\n\n{resumo}\n\n{link}\n\n{hashtags}"
		: "{title}\n\n{excerpt}\n\n{link}\n\n{hashtags}";
}

function postador_settings() {
	$saved = get_option( 'postador_settings', array() );
	return array_merge(
		array(
			'company_id'     => '',
			'accounts'       => array(),
			'template'       => postador_default_template(),
			'auto'           => false,
			'delay'          => 0, // Minutos entre a publicação no site e nas redes.
			'post_types'     => array( 'post' ),
			'fallback_image' => 0,
		),
		is_array( $saved ) ? $saved : array()
	);
}

// A chave pode ficar no wp-config.php (POSTADOR_API_KEY) em vez do banco.
function postador_api_key() {
	if ( defined( 'POSTADOR_API_KEY' ) && POSTADOR_API_KEY ) {
		return (string) POSTADOR_API_KEY;
	}
	return (string) get_option( 'postador_api_key', '' );
}

// Pronto para enviar: tem chave e empresa escolhida.
function postador_ready() {
	return '' !== postador_api_key() && '' !== postador_settings()['company_id'];
}

/**
 * Chama a API. Devolve o corpo da resposta ou WP_Error com os dados:
 *   status = código HTTP (0 = não houve resposta)
 *   retry  = vale repetir o mesmo pedido mais tarde
 *   wait   = segundos pedidos pelo servidor antes de repetir
 *
 * @param string $method GET, POST, PATCH ou DELETE.
 * @param string $path   Ex.: /posts.
 * @param array  $args   body (texto), headers, timeout, key.
 */
function postador_api( $method, $path, $args = array() ) {
	$key = isset( $args['key'] ) ? $args['key'] : postador_api_key();
	if ( '' === $key ) {
		return new WP_Error( 'no_key', __( 'Connect Postador in Settings › Postador.', 'postador-site-social-publisher' ), array( 'status' => 0, 'retry' => false, 'wait' => 0 ) );
	}
	$response = wp_remote_request(
		POSTADOR_SITE . '/api/v1' . $path,
		array(
			'method'      => $method,
			'timeout'     => isset( $args['timeout'] ) ? $args['timeout'] : 20,
			'redirection' => 0, // A chave nunca segue para outro endereço.
			'user-agent'  => 'Postador-WordPress/' . POSTADOR_VERSION,
			'headers'     => array_merge(
				array(
					'Authorization' => 'Bearer ' . $key,
					'Accept'        => 'application/json',
				),
				isset( $args['headers'] ) ? $args['headers'] : array()
			),
			'body'        => isset( $args['body'] ) ? $args['body'] : null,
		)
	);
	if ( is_wp_error( $response ) ) {
		return new WP_Error(
			'network',
			/* translators: %s: technical reason. */
			sprintf( __( 'Could not reach Postador (%s).', 'postador-site-social-publisher' ), $response->get_error_message() ),
			array( 'status' => 0, 'retry' => true, 'wait' => 0 )
		);
	}
	$status = (int) wp_remote_retrieve_response_code( $response );
	$data   = json_decode( wp_remote_retrieve_body( $response ), true );
	if ( $status >= 200 && $status < 300 && is_array( $data ) ) {
		return $data;
	}
	$code    = isset( $data['error']['code'] ) ? (string) $data['error']['code'] : 'http_' . $status;
	$message = isset( $data['error']['message'] ) ? (string) $data['error']['message']
		/* translators: %d: HTTP status code. */
		: sprintf( __( 'Postador returned an error (%d). Try again in a moment.', 'postador-site-social-publisher' ), $status );
	return new WP_Error(
		$code,
		$message,
		array(
			'status' => $status,
			'retry'  => $status >= 500 || $status < 400 || in_array( $code, array( 'rate_limited', 'in_progress' ), true ),
			'wait'   => min( HOUR_IN_SECONDS, (int) wp_remote_retrieve_header( $response, 'retry-after' ) ),
		)
	);
}

function postador_api_json( $method, $path, $body, $args = array() ) {
	$args['body']    = is_string( $body ) ? $body : wp_json_encode( $body );
	$args['headers'] = array_merge( array( 'Content-Type' => 'application/json' ), isset( $args['headers'] ) ? $args['headers'] : array() );
	return postador_api( $method, $path, $args );
}

// Contas de redes da empresa escolhida, guardadas na última visita às configurações.
function postador_accounts() {
	$accounts = get_option( 'postador_accounts', array() );
	return is_array( $accounts ) ? $accounts : array();
}

function postador_refresh_accounts( $company_id ) {
	$r = postador_api( 'GET', '/companies/' . rawurlencode( $company_id ) . '/accounts' );
	if ( is_wp_error( $r ) ) {
		return $r;
	}
	$accounts = array();
	foreach ( (array) $r['data'] as $a ) {
		$accounts[] = array(
			'id'              => (string) $a['id'],
			'network'         => (string) $a['network'],
			'name'            => (string) $a['name'],
			'needs_reconnect' => ! empty( $a['needs_reconnect'] ),
		);
	}
	update_option( 'postador_accounts', $accounts, false );
	return $accounts;
}

function postador_network_label( $network ) {
	$labels = array(
		'facebook'  => 'Facebook',
		'instagram' => 'Instagram',
		'threads'   => 'Threads',
		'tiktok'    => 'TikTok',
		'pinterest' => 'Pinterest',
		'bluesky'   => 'Bluesky',
	);
	return isset( $labels[ $network ] ) ? $labels[ $network ] : ucfirst( $network );
}

// Erros de limite ou de plano: a saída é mudar de plano, não tentar de novo.
function postador_is_plan_limit( $code ) {
	return in_array( $code, array( 'monthly_limit', 'limit_reached', 'media_limit', 'plan_required' ), true );
}

function postador_plans_link() {
	return '<a href="' . esc_url( POSTADOR_SITE . '/app/plano' ) . '" target="_blank" rel="noopener">' . esc_html__( 'See plans', 'postador-site-social-publisher' ) . '</a>';
}

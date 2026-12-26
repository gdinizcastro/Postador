<?php
/**
 * Configurações › Postador: conectar com a chave, escolher a empresa e definir os padrões.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action( 'admin_menu', 'postador_menu' );
add_action( 'admin_post_postador_connect', 'postador_handle_connect' );
add_action( 'admin_post_postador_company', 'postador_handle_company' );
add_action( 'admin_post_postador_settings', 'postador_handle_settings' );
add_action( 'admin_post_postador_disconnect', 'postador_handle_disconnect' );
add_filter( 'plugin_action_links_' . plugin_basename( POSTADOR_FILE ), 'postador_action_links' );

function postador_menu() {
	$hook = add_options_page( 'Postador', 'Postador', 'manage_options', 'postador', 'postador_settings_page' );
	add_action(
		'admin_print_scripts-' . $hook,
		static function () {
			wp_enqueue_media();
			wp_enqueue_style( 'postador', plugins_url( 'assets/admin.css', POSTADOR_FILE ), array(), POSTADOR_VERSION );
			wp_enqueue_script( 'postador-settings', plugins_url( 'assets/settings.js', POSTADOR_FILE ), array( 'jquery' ), POSTADOR_VERSION, true );
			wp_localize_script(
				'postador-settings',
				'postadorSettings',
				array( 'title' => __( 'Imagem padrão', 'postador' ), 'button' => __( 'Usar esta imagem', 'postador' ) )
			);
		}
	);
}

function postador_action_links( $links ) {
	array_unshift( $links, '<a href="' . esc_url( admin_url( 'options-general.php?page=postador' ) ) . '">' . esc_html__( 'Configurações', 'postador' ) . '</a>' );
	return $links;
}

function postador_guard( $action ) {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'Você não tem permissão para mudar estas configurações.', 'postador' ), 403 );
	}
	check_admin_referer( $action );
}

function postador_back( $type, $message ) {
	set_transient( 'postador_notice_' . get_current_user_id(), array( $type, $message ), MINUTE_IN_SECONDS );
	wp_safe_redirect( admin_url( 'options-general.php?page=postador' ) );
	exit;
}

function postador_save_settings( $changes ) {
	update_option( 'postador_settings', array_merge( postador_settings(), $changes ), false );
}

// Troca a empresa e marca todas as contas que estão funcionando.
function postador_use_company( $company_id ) {
	$accounts = postador_refresh_accounts( $company_id );
	if ( is_wp_error( $accounts ) ) {
		return $accounts;
	}
	$working = wp_list_filter( $accounts, array( 'needs_reconnect' => false ) );
	postador_save_settings( array( 'company_id' => $company_id, 'accounts' => array_values( wp_list_pluck( $working, 'id' ) ) ) );
	return true;
}

function postador_handle_connect() {
	postador_guard( 'postador_connect' );
	$key = isset( $_POST['key'] ) ? trim( sanitize_text_field( wp_unslash( $_POST['key'] ) ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Missing -- conferido em postador_guard.
	if ( 0 !== strpos( $key, 'pak_' ) ) {
		postador_back( 'error', __( 'A chave começa com pak_. Copie a chave inteira no painel do Postador.', 'postador' ) );
	}
	$me = postador_api( 'GET', '/me', array( 'key' => $key ) );
	if ( is_wp_error( $me ) ) {
		postador_back( 'error', $me->get_error_message() );
	}
	if ( ! empty( $me['read_only'] ) ) {
		postador_back( 'error', __( 'Esta chave é só de leitura e não publica. Crie outra sem marcar "Só leitura".', 'postador' ) );
	}
	$companies = postador_api( 'GET', '/companies', array( 'key' => $key ) );
	if ( is_wp_error( $companies ) ) {
		postador_back( 'error', $companies->get_error_message() );
	}
	if ( empty( $companies['data'] ) ) {
		postador_back( 'error', __( 'Crie uma empresa no Postador e conecte as redes antes de continuar.', 'postador' ) );
	}
	update_option( 'postador_api_key', $key, false );
	$ids     = wp_list_pluck( $companies['data'], 'id' );
	$current = postador_settings()['company_id'];
	if ( ! in_array( $current, $ids, true ) ) {
		$r = postador_use_company( $ids[0] );
		if ( is_wp_error( $r ) ) {
			postador_back( 'error', $r->get_error_message() );
		}
	}
	postador_back( 'success', __( 'Conectado! Confira abaixo a empresa e as contas.', 'postador' ) );
}

function postador_handle_company() {
	postador_guard( 'postador_company' );
	$id = isset( $_POST['company_id'] ) ? sanitize_text_field( wp_unslash( $_POST['company_id'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Missing
	$r  = postador_use_company( $id );
	postador_back( is_wp_error( $r ) ? 'error' : 'success', is_wp_error( $r ) ? $r->get_error_message() : __( 'Empresa trocada.', 'postador' ) );
}

function postador_handle_settings() {
	postador_guard( 'postador_settings' );
	// phpcs:disable WordPress.Security.NonceVerification.Missing -- conferido em postador_guard.
	$template = isset( $_POST['template'] ) ? trim( sanitize_textarea_field( wp_unslash( $_POST['template'] ) ) ) : '';
	$accounts = isset( $_POST['accounts'] ) ? array_map( 'sanitize_text_field', (array) wp_unslash( $_POST['accounts'] ) ) : array();
	$types    = isset( $_POST['post_types'] ) ? array_map( 'sanitize_key', (array) wp_unslash( $_POST['post_types'] ) ) : array();
	$delay    = isset( $_POST['delay'] ) ? (int) $_POST['delay'] : 0;
	postador_save_settings(
		array(
			'accounts'       => array_values( array_intersect( $accounts, wp_list_pluck( postador_accounts(), 'id' ) ) ),
			'template'       => '' !== $template ? $template : postador_default_template(),
			'auto'           => ! empty( $_POST['auto'] ),
			'delay'          => in_array( $delay, postador_delays(), true ) ? $delay : 0,
			'post_types'     => array_values( array_intersect( $types, array_keys( postador_post_types() ) ) ),
			'fallback_image' => isset( $_POST['fallback_image'] ) ? absint( $_POST['fallback_image'] ) : 0,
		)
	);
	// phpcs:enable
	postador_back( 'success', __( 'Configurações salvas.', 'postador' ) );
}

function postador_handle_disconnect() {
	postador_guard( 'postador_disconnect' );
	delete_option( 'postador_api_key' );
	delete_option( 'postador_accounts' );
	postador_save_settings( array( 'company_id' => '', 'accounts' => array() ) );
	wp_unschedule_hook( 'postador_send' );
	postador_back( 'success', __( 'Desconectado. O que já estava agendado continua no Postador.', 'postador' ) );
}

function postador_delays() {
	return array( 0, 15, 30, 60, 180, 1440 );
}

function postador_delay_label( $minutes ) {
	if ( 0 === $minutes ) {
		return __( 'Assim que o post for publicado', 'postador' );
	}
	if ( $minutes < 60 ) {
		/* translators: %d: minutos. */
		return sprintf( __( '%d minutos depois do post', 'postador' ), $minutes );
	}
	if ( 1440 === $minutes ) {
		return __( '1 dia depois do post', 'postador' );
	}
	/* translators: %d: horas. */
	return sprintf( _n( '%d hora depois do post', '%d horas depois do post', $minutes / 60, 'postador' ), $minutes / 60 );
}

function postador_post_types() {
	$types = array();
	foreach ( get_post_types( array( 'public' => true, 'show_ui' => true ), 'objects' ) as $t ) {
		if ( 'attachment' !== $t->name ) {
			$types[ $t->name ] = $t->labels->name;
		}
	}
	return $types;
}

function postador_form( $action, $class = '' ) {
	echo '<form method="post" class="' . esc_attr( $class ) . '" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '"><input type="hidden" name="action" value="' . esc_attr( $action ) . '">';
	wp_nonce_field( $action );
}

function postador_settings_page() {
	$notice = get_transient( 'postador_notice_' . get_current_user_id() );
	echo '<div class="wrap"><h1>Postador</h1>';
	if ( is_array( $notice ) ) {
		delete_transient( 'postador_notice_' . get_current_user_id() );
		echo '<div class="notice notice-' . esc_attr( $notice[0] ) . '"><p>' . esc_html( $notice[1] ) . '</p></div>';
	}
	if ( '' === postador_api_key() ) {
		postador_connect_card();
		echo '</div>';
		return;
	}
	$me        = postador_api( 'GET', '/me' );
	$companies = is_wp_error( $me ) ? $me : postador_api( 'GET', '/companies' );
	if ( is_wp_error( $companies ) ) {
		echo '<div class="notice notice-error"><p>' . esc_html( $companies->get_error_message() ) . '</p></div>';
		// Chave apagada ou inválida: deixa colar outra sem perder as configurações.
		if ( 'unauthorized' === $companies->get_error_code() ) {
			postador_connect_card();
		}
		postador_disconnect_form();
		echo '</div>';
		return;
	}
	postador_account_card( $me, $companies['data'] );
	if ( '' !== postador_settings()['company_id'] ) {
		$r = postador_refresh_accounts( postador_settings()['company_id'] );
		if ( is_wp_error( $r ) ) {
			echo '<div class="notice notice-error"><p>' . esc_html( $r->get_error_message() ) . '</p></div>';
		}
		postador_defaults_card();
		postador_history_card();
	}
	echo '</div>';
}

function postador_connect_card() {
	echo '<div class="postador-card"><h2>' . esc_html__( 'Conectar sua conta', 'postador' ) . '</h2>';
	echo '<p>' . esc_html__( 'Publique no seu site e o Postador leva o post para as suas redes sociais. Funciona também com a conta grátis, dentro dos limites dela.', 'postador' ) . '</p>';
	echo '<p>' . esc_html__( 'Ainda não tem conta?', 'postador' ) . ' <a href="' . esc_url( POSTADOR_SITE . '/cadastrar' ) . '" target="_blank" rel="noopener">' . esc_html__( 'Criar conta no Postador', 'postador' ) . '</a></p><ol>';
	echo '<li>' . wp_kses_post(
		sprintf(
			/* translators: %s: endereço da tela da API. */
			__( 'Abra a tela <a href="%s" target="_blank" rel="noopener">API do Postador</a> e crie uma chave.', 'postador' ),
			esc_url( POSTADOR_SITE . '/app/api' )
		)
	) . '</li><li>' . esc_html__( 'Copie a chave e cole aqui.', 'postador' ) . '</li></ol>';
	if ( defined( 'POSTADOR_API_KEY' ) && POSTADOR_API_KEY ) {
		echo '<p>' . esc_html__( 'A chave está definida no arquivo wp-config.php. Troque por lá.', 'postador' ) . '</p></div>';
		return;
	}
	postador_form( 'postador_connect' );
	echo '<p><label for="postador-key" class="screen-reader-text">' . esc_html__( 'Chave da API', 'postador' ) . '</label><input id="postador-key" type="password" name="key" class="regular-text" placeholder="pak_…" autocomplete="off" required> ';
	echo '<button class="button button-primary">' . esc_html__( 'Conectar', 'postador' ) . '</button></p></form></div>';
}

function postador_disconnect_form() {
	if ( defined( 'POSTADOR_API_KEY' ) && POSTADOR_API_KEY ) {
		return;
	}
	postador_form( 'postador_disconnect' );
	echo '<button class="button-link button-link-delete">' . esc_html__( 'Desconectar do Postador', 'postador' ) . '</button></form>';
}

function postador_account_card( $me, $companies ) {
	$current = postador_settings()['company_id'];
	echo '<div class="postador-card"><h2>' . esc_html__( 'Conta', 'postador' ) . '</h2><p>';
	echo esc_html(
		sprintf(
			/* translators: 1: plano, 2: posts usados, 3: limite do mês. */
			__( 'Conectado ao plano %1$s. Neste mês, %2$s de %3$s posts enviados pela API.', 'postador' ),
			$me['plan'],
			number_format_i18n( $me['posts_this_month']['used'] ),
			number_format_i18n( $me['posts_this_month']['limit'] )
		)
	);
	// Contas com limite de posts agendados ao mesmo tempo (plano grátis).
	if ( isset( $me['scheduled_now']['limit'] ) ) {
		/* translators: 1: posts agendados agora, 2: limite. */
		echo ' ' . esc_html( sprintf( __( 'Agendados agora: %1$s de %2$s.', 'postador' ), number_format_i18n( $me['scheduled_now']['used'] ), number_format_i18n( $me['scheduled_now']['limit'] ) ) );
	}
	echo '</p>';
	$left = max( 0, $me['posts_this_month']['limit'] - $me['posts_this_month']['used'] );
	if ( 0 === $left ) {
		echo '<p class="postador-note postador-bad"><strong>' . esc_html__( 'Você chegou ao limite do mês.', 'postador' ) . '</strong> ' . esc_html__( 'Os próximos posts do site só vão para as redes no mês que vem ou em um plano maior.', 'postador' ) . ' ' . postador_plans_link() . '</p>'; // phpcs:ignore WordPress.Security.EscapeOutput -- link já escapado.
	} elseif ( $left <= $me['posts_this_month']['limit'] / 5 ) {
		/* translators: %s: quantidade de posts. */
		echo '<p class="postador-note">' . esc_html( sprintf( _n( 'Resta %s post neste mês.', 'Restam %s posts neste mês.', $left, 'postador' ), number_format_i18n( $left ) ) ) . ' ' . postador_plans_link() . '</p>'; // phpcs:ignore WordPress.Security.EscapeOutput -- link já escapado.
	}
	postador_form( 'postador_company' );
	echo '<p><label for="postador-company"><strong>' . esc_html__( 'Empresa', 'postador' ) . '</strong></label> <select id="postador-company" name="company_id">';
	if ( ! in_array( $current, wp_list_pluck( $companies, 'id' ), true ) ) {
		echo '<option value="">' . esc_html__( 'Escolha…', 'postador' ) . '</option>';
	}
	foreach ( $companies as $c ) {
		echo '<option value="' . esc_attr( $c['id'] ) . '"' . selected( $c['id'], $current, false ) . '>' . esc_html( $c['name'] ) . '</option>';
	}
	echo '</select> <button class="button">' . esc_html__( 'Trocar', 'postador' ) . '</button></p></form>';
	postador_disconnect_form();
	echo '</div>';
}

function postador_defaults_card() {
	$s        = postador_settings();
	$accounts = postador_accounts();
	echo '<div class="postador-card"><h2>' . esc_html__( 'Como enviar', 'postador' ) . '</h2>';
	postador_form( 'postador_settings' );
	echo '<table class="form-table" role="presentation"><tr><th scope="row">' . esc_html__( 'Contas', 'postador' ) . '</th><td>';
	if ( $accounts ) {
		postador_account_checkboxes( $accounts, $s['accounts'], 'accounts[]' );
		if ( in_array( 'tiktok', wp_list_pluck( $accounts, 'network' ), true ) ) {
			echo '<p class="description">' . esc_html__( 'O TikTok exige que você confirme cada post no Postador antes de ele sair.', 'postador' ) . '</p>';
		}
	} else {
		echo '<a href="' . esc_url( POSTADOR_SITE . '/app/contas' ) . '" target="_blank" rel="noopener">' . esc_html__( 'Conecte as redes desta empresa no Postador', 'postador' ) . '</a>';
	}
	echo '<p class="description">' . esc_html__( 'YouTube e X não recebem posts pelo plugin.', 'postador' ) . '</p></td></tr>';

	echo '<tr><th scope="row">' . esc_html__( 'Envio automático', 'postador' ) . '</th><td><label><input type="checkbox" name="auto" value="1"' . checked( $s['auto'], true, false ) . '> ' . esc_html__( 'Enviar todo post novo às redes', 'postador' ) . '</label>';
	echo '<p class="description">' . esc_html__( 'Desligado, você marca em cada post se ele vai para as redes.', 'postador' ) . '</p></td></tr>';

	echo '<tr><th scope="row"><label for="postador-delay">' . esc_html__( 'Quando sai nas redes', 'postador' ) . '</label></th><td><select id="postador-delay" name="delay">';
	foreach ( postador_delays() as $d ) {
		echo '<option value="' . (int) $d . '"' . selected( $d, (int) $s['delay'], false ) . '>' . esc_html( postador_delay_label( $d ) ) . '</option>';
	}
	echo '</select></td></tr>';

	echo '<tr><th scope="row"><label for="postador-template">' . esc_html__( 'Modelo da legenda', 'postador' ) . '</label></th><td><textarea id="postador-template" name="template" rows="8">' . esc_textarea( $s['template'] ) . '</textarea>';
	echo '<p class="description">' . esc_html__( 'Códigos: {titulo}, {resumo}, {link}, {hashtags} (as tags do post) e {site}. Onde o texto não couber, o plugin encurta e mantém o link.', 'postador' ) . '</p></td></tr>';

	echo '<tr><th scope="row">' . esc_html__( 'Imagem padrão', 'postador' ) . '</th><td>';
	$image = $s['fallback_image'] ? wp_get_attachment_image_url( $s['fallback_image'], 'medium' ) : '';
	echo '<img class="postador-preview" id="postador-image-preview" alt=""' . ( $image ? ' src="' . esc_url( $image ) . '"' : '' ) . '><input type="hidden" id="postador-image" name="fallback_image" value="' . (int) $s['fallback_image'] . '">';
	echo '<button type="button" class="button" id="postador-image-pick">' . esc_html__( 'Escolher imagem', 'postador' ) . '</button> <button type="button" class="button-link" id="postador-image-clear"' . ( $image ? '' : ' hidden' ) . '>' . esc_html__( 'Tirar', 'postador' ) . '</button>';
	echo '<p class="description">' . esc_html__( 'Usada quando o post não tem nenhuma imagem.', 'postador' ) . '</p></td></tr>';

	echo '<tr><th scope="row">' . esc_html__( 'Onde usar', 'postador' ) . '</th><td>';
	foreach ( postador_post_types() as $name => $label ) {
		echo '<label class="postador-account"><input type="checkbox" name="post_types[]" value="' . esc_attr( $name ) . '"' . checked( in_array( $name, $s['post_types'], true ), true, false ) . '> ' . esc_html( $label ) . '</label>';
	}
	echo '</td></tr></table>';
	submit_button( __( 'Salvar', 'postador' ) );
	echo '</form></div>';
}

// Últimos envios, para achar um erro sem abrir post por post.
function postador_history_card() {
	$posts = get_posts(
		array(
			'post_type'   => array_keys( postador_post_types() ),
			'post_status' => 'any',
			'numberposts' => 10,
			'meta_key'    => '_postador_job', // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key -- 10 linhas, só nesta tela.
		)
	);
	if ( ! $posts ) {
		return;
	}
	$states = array(
		'waiting'  => __( 'Enviando', 'postador' ),
		'queued'   => __( 'Enviando', 'postador' ),
		'error'    => __( 'Não foi enviado', 'postador' ),
		'canceled' => __( 'Cancelado', 'postador' ),
	);
	echo '<div class="postador-card"><h2>' . esc_html__( 'Últimos envios', 'postador' ) . '</h2><table class="widefat striped"><thead><tr><th>' . esc_html__( 'Post', 'postador' ) . '</th><th>' . esc_html__( 'Situação', 'postador' ) . '</th></tr></thead><tbody>';
	$checks = 3; // Poucas consultas por visita: cada plano tem um limite de chamadas por minuto.
	foreach ( $posts as $p ) {
		$job = postador_job( $p->ID );
		if ( $checks > 0 && ( 'sent' !== $job['state'] || 'published' !== $job['result']['status'] ) ) {
			$job = postador_sync( $p->ID );
			--$checks;
		}
		if ( ! $job ) {
			continue;
		}
		$label = 'sent' === $job['state'] ? postador_status_label( $job['result']['status'] ) : $states[ $job['state'] ];
		$title = get_the_title( $p );
		echo '<tr><td><a href="' . esc_url( (string) get_edit_post_link( $p->ID, 'raw' ) ) . '">' . esc_html( '' !== $title ? postador_plain( $title ) : __( '(sem título)', 'postador' ) ) . '</a></td><td>' . esc_html( $label );
		if ( ! empty( $job['error'] ) ) {
			echo '<br><small>' . esc_html( $job['error'] ) . '</small>' . ( postador_is_plan_limit( $job['code'] ) ? ' ' . postador_plans_link() : '' ); // phpcs:ignore WordPress.Security.EscapeOutput -- link já escapado.
		}
		echo '</td></tr>';
	}
	echo '</tbody></table></div>';
}

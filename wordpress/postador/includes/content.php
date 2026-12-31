<?php
/**
 * Monta a legenda e a imagem a partir de um post do site.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function postador_plain( $html ) {
	$text = html_entity_decode( wp_strip_all_tags( (string) $html ), ENT_QUOTES | ENT_HTML5, 'UTF-8' );
	return trim( preg_replace( '/[ \t\x{00A0}]+/u', ' ', $text ) );
}

function postador_link( $post ) {
	return (string) apply_filters( 'postador_link', get_permalink( $post ), $post );
}

function postador_excerpt( $post ) {
	if ( has_excerpt( $post ) ) {
		return postador_plain( $post->post_excerpt );
	}
	$content = strip_shortcodes( excerpt_remove_blocks( $post->post_content ) );
	return postador_plain( wp_trim_words( $content, 40, '…' ) );
}

// Tags do post (ou de produto) viram hashtags: "Bolo de pote" => #bolodepote.
function postador_hashtags( $post ) {
	$tags = array();
	foreach ( array( 'post_tag', 'product_tag' ) as $taxonomy ) {
		$terms = taxonomy_exists( $taxonomy ) ? get_the_terms( $post, $taxonomy ) : false;
		foreach ( is_array( $terms ) ? $terms : array() as $term ) {
			$tag = preg_replace( '/[^\p{L}\p{M}\p{N}_]+/u', '', postador_plain( $term->name ) );
			if ( '' !== $tag ) {
				$tags[] = '#' . ( function_exists( 'mb_strtolower' ) ? mb_strtolower( $tag ) : $tag );
			}
		}
	}
	return implode( ' ', array_slice( array_unique( $tags ), 0, 10 ) );
}

// Troca os códigos do modelo pelos dados do post. Também vale para a legenda escrita no próprio post.
function postador_caption( $post, $template ) {
	// Os códigos valem em português e em inglês, qualquer que seja o idioma do site.
	$title   = postador_plain( get_the_title( $post ) );
	$excerpt = postador_excerpt( $post );
	$text    = strtr(
		str_replace( "\r\n", "\n", $template ),
		array(
			'{titulo}'   => $title,
			'{title}'    => $title,
			'{resumo}'   => $excerpt,
			'{excerpt}'  => $excerpt,
			'{link}'     => postador_link( $post ),
			'{hashtags}' => postador_hashtags( $post ),
			'{site}'     => postador_plain( get_bloginfo( 'name' ) ),
		)
	);
	$text = trim( preg_replace( "/\n{3,}/", "\n\n", $text ) );
	return (string) apply_filters( 'postador_caption', $text, $post );
}

// Encurta a legenda para caber na rede: primeiro saem as hashtags, depois o texto é cortado. O link fica.
function postador_fit( $text, $max, $link = '', $hashtags = '' ) {
	if ( mb_strlen( $text ) <= $max ) {
		return $text;
	}
	if ( '' !== $hashtags ) {
		$text = trim( preg_replace( "/\n{3,}/", "\n\n", str_replace( $hashtags, '', $text ) ) );
		if ( mb_strlen( $text ) <= $max ) {
			return $text;
		}
	}
	$tail = '';
	if ( '' !== $link && false !== strpos( $text, $link ) && mb_strlen( $link ) < $max - 20 ) {
		$tail = "\n\n" . $link;
		$text = trim( preg_replace( "/\n{3,}/", "\n\n", str_replace( $link, '', $text ) ) );
	}
	$room = $max - mb_strlen( $tail );
	if ( mb_strlen( $text ) > $room ) {
		$text  = mb_substr( $text, 0, $room - 1 );
		$whole = preg_replace( '/\s+\S*$/u', '', $text ); // Não corta uma palavra no meio.
		if ( mb_strlen( $whole ) > $room / 2 ) {
			$text = $whole;
		}
		$text = preg_replace( '/[\s.,;:…]+$/u', '', $text ) . '…';
	}
	return $text . $tail;
}

// Legendas próprias só para as contas em que o texto completo não cabe.
function postador_captions_by_account( $post, $caption, $account_ids ) {
	$limits = array( 'bluesky' => 300, 'threads' => 500, 'pinterest' => 800, 'instagram' => 2200, 'tiktok' => 4000 );
	$out    = array();
	foreach ( postador_accounts() as $a ) {
		if ( ! in_array( $a['id'], $account_ids, true ) || ! isset( $limits[ $a['network'] ] ) ) {
			continue;
		}
		$fit = postador_fit( $caption, $limits[ $a['network'] ], postador_link( $post ), postador_hashtags( $post ) );
		if ( $fit !== $caption ) {
			$out[ $a['id'] ] = $fit;
		}
	}
	return $out;
}

// Imagem do post: destacada, depois a primeira do texto, depois a primeira anexada, depois a padrão.
// Devolve array( 'id' => anexo ) ou array( 'url' => endereço externo ), ou null.
function postador_find_image( $post ) {
	$id = (int) get_post_thumbnail_id( $post );
	if ( $id && wp_attachment_is_image( $id ) ) {
		return array( 'id' => $id );
	}
	if ( preg_match( '/<img\b[^>]*>/i', $post->post_content, $img ) ) {
		if ( preg_match( '/wp-image-(\d+)/', $img[0], $m ) && wp_attachment_is_image( (int) $m[1] ) ) {
			return array( 'id' => (int) $m[1] );
		}
		if ( preg_match( '/\bsrc=["\'](https?:[^"\']+)["\']/i', $img[0], $m ) ) {
			$url = html_entity_decode( $m[1], ENT_QUOTES );
			$id  = attachment_url_to_postid( $url );
			return $id ? array( 'id' => $id ) : array( 'url' => $url );
		}
	}
	$attached = get_attached_media( 'image', $post );
	if ( $attached ) {
		return array( 'id' => (int) reset( $attached )->ID );
	}
	$id = (int) postador_settings()['fallback_image'];
	return $id && wp_attachment_is_image( $id ) ? array( 'id' => $id ) : null;
}

const POSTADOR_IMAGE_SIDE  = 2048;
const POSTADOR_IMAGE_BYTES = 8000000;

/**
 * Bytes da imagem em JPEG, o único formato aceito por todas as redes.
 * PNG, WebP, GIF e AVIF são convertidos, com fundo branco no lugar da transparência.
 */
function postador_image_jpeg( $attachment_id ) {
	$fail = new WP_Error( 'image', __( 'Could not prepare the image for this post. Use a JPG or PNG photo.', 'postador-site-social-publisher' ), array( 'status' => 0, 'retry' => false, 'wait' => 0 ) );
	$file = get_attached_file( $attachment_id );
	if ( ! $file || ! is_readable( $file ) ) {
		return new WP_Error( 'image_missing', __( 'The image file was not found on this site.', 'postador-site-social-publisher' ), array( 'status' => 0, 'retry' => false, 'wait' => 0 ) );
	}
	if ( 'image/jpeg' === wp_get_image_mime( $file ) && filesize( $file ) <= POSTADOR_IMAGE_BYTES ) {
		return file_get_contents( $file ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- arquivo local.
	}

	wp_raise_memory_limit( 'image' );
	$source = function_exists( 'imagecreatefromstring' )
		? @imagecreatefromstring( file_get_contents( $file ) ) // phpcs:ignore WordPress.PHP.NoSilencedErrors, WordPress.WP.AlternativeFunctions
		: false;
	if ( $source ) {
		$w     = imagesx( $source );
		$h     = imagesy( $source );
		$scale = min( 1, POSTADOR_IMAGE_SIDE / max( $w, $h ) );
		$nw    = max( 1, (int) round( $w * $scale ) );
		$nh    = max( 1, (int) round( $h * $scale ) );
		$out   = imagecreatetruecolor( $nw, $nh );
		imagefill( $out, 0, 0, imagecolorallocate( $out, 255, 255, 255 ) );
		imagecopyresampled( $out, $source, 0, 0, 0, 0, $nw, $nh, $w, $h );
		ob_start();
		imagejpeg( $out, null, 88 );
		$bytes = ob_get_clean();
		return $bytes ? $bytes : $fail;
	}

	// Sem suporte do GD a este formato: tenta o editor do WordPress (Imagick).
	$editor = wp_get_image_editor( $file );
	if ( is_wp_error( $editor ) ) {
		return $fail;
	}
	$editor->resize( POSTADOR_IMAGE_SIDE, POSTADOR_IMAGE_SIDE );
	$saved = $editor->save( trailingslashit( get_temp_dir() ) . wp_unique_id( 'postador-' ) . wp_generate_password( 8, false ) . '.jpg', 'image/jpeg' );
	if ( is_wp_error( $saved ) ) {
		return $fail;
	}
	$bytes = file_get_contents( $saved['path'] ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
	wp_delete_file( $saved['path'] );
	return $bytes ? $bytes : $fail;
}

// Envia a imagem ao Postador e devolve o id do arquivo lá.
function postador_upload_image( $post ) {
	$image = postador_find_image( $post );
	if ( ! $image ) {
		return new WP_Error( 'no_image', __( 'Networks need an image. Set the featured image of the post or a default image in Settings › Postador.', 'postador-site-social-publisher' ), array( 'status' => 0, 'retry' => false, 'wait' => 0 ) );
	}
	$url = isset( $image['url'] ) ? $image['url'] : '';
	if ( ! $url ) {
		$bytes = postador_image_jpeg( $image['id'] );
		if ( ! is_wp_error( $bytes ) ) {
			$r = postador_api( 'POST', '/media', array( 'body' => $bytes, 'timeout' => 90, 'headers' => array( 'Content-Type' => 'image/jpeg' ) ) );
			return is_wp_error( $r ) ? $r : (string) $r['id'];
		}
		if ( 'image_missing' !== $bytes->get_error_code() ) {
			return $bytes;
		}
		// Sites que guardam as imagens em outro servidor: o Postador baixa pelo endereço.
		$url = (string) wp_get_attachment_url( $image['id'] );
		if ( ! $url ) {
			return $bytes;
		}
	}
	$r = postador_api_json( 'POST', '/media', array( 'url' => $url ), array( 'timeout' => 90 ) );
	return is_wp_error( $r ) ? $r : (string) $r['id'];
}

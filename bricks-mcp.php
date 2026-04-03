<?php
/**
 * Plugin Name: Bricks MCP
 * Description: Exposes Bricks Builder data via REST API for the Bricks MCP server.
 * Version: 1.1.0
 * Author: Webshore
 */

defined( 'ABSPATH' ) || exit;

/**
 * Expose bricks_template post type to the REST API.
 */
add_filter( 'register_post_type_args', function ( array $args, string $post_type ): array {
	if ( $post_type === 'bricks_template' ) {
		$args['show_in_rest'] = true;
	}
	return $args;
}, 10, 2 );

/**
 * Expose Bricks meta via REST fields with proper serialization.
 *
 * _bricks_page_content_2: stored as serialized PHP array, exposed as JSON string.
 * _bricks_page_css_2: stored and exposed as plain string.
 */
add_action( 'rest_api_init', function () {
	$post_types = [ 'page', 'post', 'bricks_template' ];

	foreach ( $post_types as $post_type ) {
		// Elements array — handle JSON <-> PHP array conversion.
		register_rest_field( $post_type, 'meta', [
			'get_callback'    => function ( $post ) {
				$content = get_post_meta( $post['id'], '_bricks_page_content_2', true );
				$css     = get_post_meta( $post['id'], '_bricks_page_css_2', true );

				// Bricks stores elements as a PHP array; encode to JSON string for REST.
				if ( is_array( $content ) ) {
					$content = wp_json_encode( $content );
				}

				return [
					'_bricks_page_content_2' => $content ?: '[]',
					'_bricks_page_css_2'     => $css ?: '',
				];
			},
			'update_callback' => function ( $value, $post ) {
				if ( ! current_user_can( 'edit_post', $post->ID ) ) {
					return;
				}

				if ( isset( $value['_bricks_page_content_2'] ) ) {
					$content = $value['_bricks_page_content_2'];
					// REST sends JSON string; decode to PHP array for Bricks.
					if ( is_string( $content ) ) {
						$decoded = json_decode( $content, true );
						if ( is_array( $decoded ) ) {
							$content = $decoded;
						}
					}
					update_post_meta( $post->ID, '_bricks_page_content_2', $content );
				}

				if ( isset( $value['_bricks_page_css_2'] ) ) {
					update_post_meta( $post->ID, '_bricks_page_css_2', sanitize_text_field( $value['_bricks_page_css_2'] ) );
				}
			},
			'schema'          => [
				'type'       => 'object',
				'properties' => [
					'_bricks_page_content_2' => [ 'type' => 'string' ],
					'_bricks_page_css_2'     => [ 'type' => 'string' ],
				],
			],
		] );
	}

	// GET /bricks/v1/get-global-classes
	register_rest_route( 'bricks/v1', '/get-global-classes', [
		'methods'             => 'GET',
		'callback'            => function () {
			$classes = get_option( 'bricks_global_classes', [] );
			if ( is_string( $classes ) ) {
				$classes = json_decode( $classes, true ) ?: [];
			}
			return new WP_REST_Response( $classes, 200 );
		},
		'permission_callback' => function () {
			return current_user_can( 'edit_posts' );
		},
	] );

	// POST /bricks/v1/set-global-classes
	register_rest_route( 'bricks/v1', '/set-global-classes', [
		'methods'             => 'POST',
		'callback'            => function ( $request ) {
			$classes = $request->get_param( 'classes' );

			if ( ! is_array( $classes ) ) {
				return new WP_REST_Response( [ 'error' => 'classes must be an array' ], 400 );
			}

			// Filter out empty entries and reindex (same as Bricks core)
			$classes = array_values( array_filter( $classes ) );

			if ( empty( $classes ) ) {
				return new WP_REST_Response( [ 'error' => 'classes array must not be empty' ], 400 );
			}

			$result    = update_option( 'bricks_global_classes', $classes );
			$timestamp = time();
			$user_id   = get_current_user_id();

			update_option( 'bricks_global_classes_timestamp', $timestamp );
			update_option( 'bricks_global_classes_user', $user_id );

			return new WP_REST_Response( [
				'success'   => true,
				'updated'   => $result,
				'count'     => count( $classes ),
				'timestamp' => $timestamp,
				'user_id'   => $user_id,
			], 200 );
		},
		'permission_callback' => function () {
			return current_user_can( 'edit_posts' );
		},
	] );

	// GET /bricks/v1/get-settings
	register_rest_route( 'bricks/v1', '/get-settings', [
		'methods'             => 'GET',
		'callback'            => function () {
			$settings = get_option( 'bricks_global_settings', [] );
			if ( is_string( $settings ) ) {
				$settings = json_decode( $settings, true ) ?: [];
			}
			return new WP_REST_Response( $settings, 200 );
		},
		'permission_callback' => function () {
			return current_user_can( 'manage_options' );
		},
	] );
} );

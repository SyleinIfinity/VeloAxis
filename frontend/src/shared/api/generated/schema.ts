// Generated from contracts/openapi/openapi.json. Do not edit.

export interface paths {
    "/api/v1/admin/brands": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Admin Brands */
        get: operations["admin_brands_api_v1_admin_brands_get"];
        put?: never;
        /** Create Brand */
        post: operations["create_brand_api_v1_admin_brands_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/brands/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update Brand */
        patch: operations["update_brand_api_v1_admin_brands__id__patch"];
        trace?: never;
    };
    "/api/v1/admin/categories": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Admin Categories */
        get: operations["admin_categories_api_v1_admin_categories_get"];
        put?: never;
        /** Create Category */
        post: operations["create_category_api_v1_admin_categories_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/categories/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update Category */
        patch: operations["update_category_api_v1_admin_categories__id__patch"];
        trace?: never;
    };
    "/api/v1/admin/products": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Admin Products */
        get: operations["admin_products_api_v1_admin_products_get"];
        put?: never;
        /** Create Product */
        post: operations["create_product_api_v1_admin_products_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/products/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Admin Product */
        get: operations["admin_product_api_v1_admin_products__id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update Product */
        patch: operations["update_product_api_v1_admin_products__id__patch"];
        trace?: never;
    };
    "/api/v1/admin/products/{id}/discontinue": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Discontinue */
        post: operations["discontinue_api_v1_admin_products__id__discontinue_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/products/{id}/hide": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Hide */
        post: operations["hide_api_v1_admin_products__id__hide_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/products/{id}/images": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Replace Images */
        put: operations["replace_images_api_v1_admin_products__id__images_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/products/{id}/publish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Publish */
        post: operations["publish_api_v1_admin_products__id__publish_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/products/{id}/variants": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create Variant */
        post: operations["create_variant_api_v1_admin_products__id__variants_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/variants/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update Variant */
        patch: operations["update_variant_api_v1_admin_variants__id__patch"];
        trace?: never;
    };
    "/api/v1/admin/variants/{id}/stock-adjustments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Adjust Stock */
        post: operations["adjust_stock_api_v1_admin_variants__id__stock_adjustments_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/voucher-programs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Programs */
        get: operations["programs_api_v1_admin_voucher_programs_get"];
        put?: never;
        /** Create Program */
        post: operations["create_program_api_v1_admin_voucher_programs_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/voucher-programs/{program_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Program */
        get: operations["program_api_v1_admin_voucher_programs__program_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update Program */
        patch: operations["update_program_api_v1_admin_voucher_programs__program_id__patch"];
        trace?: never;
    };
    "/api/v1/admin/voucher-programs/{program_id}/releases": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create Release */
        post: operations["create_release_api_v1_admin_voucher_programs__program_id__releases_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/voucher-releases": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Releases */
        get: operations["releases_api_v1_admin_voucher_releases_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/voucher-releases/{release_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Release */
        get: operations["release_api_v1_admin_voucher_releases__release_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update Release */
        patch: operations["update_release_api_v1_admin_voucher_releases__release_id__patch"];
        trace?: never;
    };
    "/api/v1/admin/voucher-releases/{release_id}/assignment": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Assignment */
        patch: operations["assignment_api_v1_admin_voucher_releases__release_id__assignment_patch"];
        trace?: never;
    };
    "/api/v1/admin/voucher-releases/{release_id}/audience-preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Preview */
        post: operations["preview_api_v1_admin_voucher_releases__release_id__audience_preview_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/voucher-releases/{release_id}/end": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** End */
        post: operations["end_api_v1_admin_voucher_releases__release_id__end_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/voucher-releases/{release_id}/publish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Publish */
        post: operations["publish_api_v1_admin_voucher_releases__release_id__publish_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/voucher-releases/{release_id}/resume": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Resume */
        post: operations["resume_api_v1_admin_voucher_releases__release_id__resume_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Login */
        post: operations["login"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Logout */
        post: operations["logout"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/password/forgot": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Forgot Password */
        post: operations["forgotPassword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/password/reset": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reset Password */
        post: operations["resetPassword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/providers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Providers */
        get: operations["getAuthProviders"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/register": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Register */
        post: operations["register"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/register/send-otp": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Send Registration Otp */
        post: operations["sendRegistrationOtp"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/{provider}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Start Oauth */
        get: operations["startOAuth"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/{provider}/callback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Oauth Callback */
        get: operations["oauthCallback"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/brands": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Brands */
        get: operations["brands_api_v1_brands_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/categories": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Categories */
        get: operations["categories_api_v1_categories_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/live": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Liveness */
        get: operations["getLiveness"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/ready": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Readiness */
        get: operations["getReadiness"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/locations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Locations */
        get: operations["locations_api_v1_locations_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Me */
        get: operations["getMe"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update Me */
        patch: operations["updateMe"];
        trace?: never;
    };
    "/api/v1/me/addresses": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Addresses */
        get: operations["addresses_api_v1_me_addresses_get"];
        put?: never;
        /** Create Address */
        post: operations["create_address_api_v1_me_addresses_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/addresses/{address_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Update Address */
        put: operations["update_address_api_v1_me_addresses__address_id__put"];
        post?: never;
        /** Delete Address */
        delete: operations["delete_address_api_v1_me_addresses__address_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/addresses/{address_id}/default": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Default Address */
        put: operations["default_address_api_v1_me_addresses__address_id__default_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/email/verification": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Send Verification */
        post: operations["sendEmailVerification"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/email/verify": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Verify Email */
        post: operations["verifyEmail"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/favorites": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Favorites */
        get: operations["favorites_api_v1_me_favorites_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/favorites/{variant_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Save Favorite */
        post: operations["save_favorite_api_v1_me_favorites__variant_id__post"];
        /** Delete Favorite */
        delete: operations["delete_favorite_api_v1_me_favorites__variant_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Change Password */
        post: operations["changePassword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/password/send-otp": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Send Password Otp */
        post: operations["sendPasswordOtp"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/social/{provider}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Unlink Social */
        delete: operations["unlinkSocial"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/vouchers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Wallet */
        get: operations["wallet_api_v1_me_vouchers_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/media/{asset_id}/url": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Catalog Media */
        get: operations["catalog_media_api_v1_media__asset_id__url_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/operations/voucher-releases": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Operations */
        get: operations["operations_api_v1_operations_voucher_releases_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/operations/voucher-releases/{release_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Operation */
        get: operations["operation_api_v1_operations_voucher_releases__release_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/operations/voucher-releases/{release_id}/pause": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Pause */
        post: operations["pause_api_v1_operations_voucher_releases__release_id__pause_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/orders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Orders */
        get: operations["list_orders_api_v1_orders_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/orders/{order_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Order */
        get: operations["get_order_api_v1_orders__order_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/orders/{order_id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Cancel Order */
        post: operations["cancel_order_api_v1_orders__order_id__cancel_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/products": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Products */
        get: operations["products_api_v1_products_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/products/{slug}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Product */
        get: operations["product_api_v1_products__slug__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/promotions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Promotions */
        get: operations["promotions_api_v1_promotions_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/promotions/{release_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Promotion */
        get: operations["promotion_api_v1_promotions__release_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/promotions/{release_id}/claim": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Claim */
        post: operations["claim_api_v1_promotions__release_id__claim_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/variants": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Variants */
        get: operations["variants_api_v1_variants_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/vouchers/validate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Validate */
        post: operations["validate_api_v1_vouchers_validate_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        /** AddressDTO */
        AddressDTO: {
            /** Address Line */
            address_line: string;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Is Default */
            is_default: boolean;
            /** Province Code */
            province_code: string;
            /** Province Name */
            province_name: string;
            /** Ward Code */
            ward_code: string;
            /** Ward Name */
            ward_name: string;
        };
        /** AddressInput */
        AddressInput: {
            /** Address Line */
            address_line: string;
            /** Province Code */
            province_code: string;
            /** Ward Code */
            ward_code: string;
        };
        /** AdminImage */
        AdminImage: {
            /** Alt Text */
            alt_text: string | null;
            /**
             * Asset Id
             * Format: uuid
             */
            asset_id: string;
            /** Is Primary */
            is_primary: boolean;
            /** Sort Order */
            sort_order: number;
            /** Url */
            url: string;
            /** Variant Id */
            variant_id: string | null;
        };
        /** AdminPage */
        AdminPage: {
            /** Items */
            items: components["schemas"]["AdminProduct"][];
            /** Page */
            page: number;
            /** Pages */
            pages: number;
            /** Total */
            total: number;
        };
        /** AdminProduct */
        AdminProduct: {
            /** Available */
            available: number;
            /** Brand */
            brand: string | null;
            /** Category */
            category: string;
            /** Description */
            description: string;
            /** Id */
            id: string;
            /** Images */
            images: components["schemas"]["AdminImage"][];
            /**
             * Kind
             * @enum {string}
             */
            kind: "BIKE" | "ACCESSORY";
            /** Model Name */
            model_name: string | null;
            /** Model Year */
            model_year: number | null;
            /** Name */
            name: string;
            /** On Hand */
            on_hand: number;
            /** Reserved */
            reserved: number;
            /** Short Description */
            short_description: string | null;
            /** Sku Count */
            sku_count: number;
            /** Slug */
            slug: string;
            source_info: components["schemas"]["JsonValue"];
            specs: components["schemas"]["JsonValue"];
            /**
             * Status
             * @enum {string}
             */
            status: "DRAFT" | "ACTIVE" | "HIDDEN" | "DISCONTINUED";
            /** Variants */
            variants: components["schemas"]["AdminVariant"][];
            /** Version */
            version: number;
            /** Warranty Months */
            warranty_months: number | null;
        };
        /** AdminVariant */
        AdminVariant: {
            /** Available */
            available: number;
            /** Color */
            color: string;
            /** Id */
            id: string;
            /** List Price */
            list_price: number;
            /** On Hand */
            on_hand: number;
            option_values: components["schemas"]["JsonValue"];
            /** Reserved */
            reserved: number;
            /** Size */
            size: string;
            /** Sku */
            sku: string;
            specs: components["schemas"]["JsonValue"];
            /**
             * Status
             * @enum {string}
             */
            status: "ACTIVE" | "HIDDEN" | "DISCONTINUED";
            /** Version */
            version: number;
        };
        /** AssignmentInput */
        AssignmentInput: {
            /** Assigned Staff Id */
            assigned_staff_id: string | null;
            /** Version */
            version: number;
        };
        /** AudienceCustomerDTO */
        AudienceCustomerDTO: {
            /** Completed Orders */
            completed_orders: number;
            /** Email */
            email: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string | null;
            /** Total Spent */
            total_spent: number;
        };
        /** AudienceInput */
        AudienceInput: {
            /**
             * Ends At
             * Format: date-time
             */
            ends_at: string;
            /**
             * Min Completed Orders
             * @default 1
             */
            min_completed_orders: number;
            /**
             * Min Total Spent
             * @default 0
             */
            min_total_spent: number;
            /**
             * Starts At
             * Format: date-time
             */
            starts_at: string;
        };
        /** AudiencePreviewDTO */
        AudiencePreviewDTO: {
            /** Items */
            items: components["schemas"]["AudienceCustomerDTO"][];
            /** Over Quota */
            over_quota: boolean;
            /** Quota */
            quota: number;
            /** Total */
            total: number;
        };
        /** AuthMessage */
        AuthMessage: {
            /** Message */
            message: string;
        };
        /** AuthProvidersResponse */
        AuthProvidersResponse: {
            /** Facebook */
            facebook: boolean;
            /** Google */
            google: boolean;
        };
        /** BasketItem */
        BasketItem: {
            /** Quantity */
            quantity: number;
            /** Variant Id */
            variant_id: string;
        };
        /** Brand */
        Brand: {
            /** Country */
            country: string | null;
            /** Description */
            description: string | null;
            /** Id */
            id: string;
            /** Image */
            image: string;
            /** Is Active */
            is_active: boolean;
            /** Logo Asset Id */
            logo_asset_id: string | null;
            /** Name */
            name: string;
            /** Slug */
            slug: string;
            /** Version */
            version: number;
        };
        /** BrandCreate */
        BrandCreate: {
            /** Country */
            country?: string | null;
            /**
             * Description
             * @default
             */
            description: string;
            /**
             * Is Active
             * @default true
             */
            is_active: boolean;
            /** Logo Asset Id */
            logo_asset_id?: string | null;
            /** Name */
            name: string;
            /** Slug */
            slug: string;
        };
        /** BrandPatch */
        BrandPatch: {
            /** Country */
            country?: string | null;
            /** Description */
            description?: string | null;
            /** Is Active */
            is_active?: boolean | null;
            /** Logo Asset Id */
            logo_asset_id?: string | null;
            /** Name */
            name?: string | null;
            /** Slug */
            slug?: string | null;
            /** Version */
            version: number;
        };
        /** CatalogDetail */
        CatalogDetail: {
            /** Brand */
            brand: string | null;
            /** Brand Id */
            brand_id: string | null;
            /** Category */
            category: string;
            /** Category Name */
            category_name: string;
            /** Description */
            description: string;
            /** Has Voucher */
            has_voucher: boolean;
            /** Id */
            id: string;
            /** Images */
            images: components["schemas"]["CatalogImage"][];
            /** In Stock */
            in_stock: boolean;
            /**
             * Kind
             * @enum {string}
             */
            kind: "BIKE" | "ACCESSORY";
            /** Matched Variant Ids */
            matched_variant_ids: string[];
            /** Name */
            name: string;
            /** Price Max */
            price_max: number;
            /** Price Min */
            price_min: number;
            /** Primary Image */
            primary_image: string;
            /** Slug */
            slug: string;
            specs: components["schemas"]["JsonValue"];
            /** Variants */
            variants: components["schemas"]["PublicVariant"][];
            /** Warranty Months */
            warranty_months: number | null;
        };
        /** CatalogImage */
        CatalogImage: {
            /** Alt Text */
            alt_text: string | null;
            /** Is Primary */
            is_primary: boolean;
            /** Url */
            url: string;
            /** Variant Id */
            variant_id: string | null;
        };
        /** CatalogItem */
        CatalogItem: {
            /** Brand */
            brand: string | null;
            /** Brand Id */
            brand_id: string | null;
            /** Category */
            category: string;
            /** Category Name */
            category_name: string;
            /** Has Voucher */
            has_voucher: boolean;
            /** Id */
            id: string;
            /** In Stock */
            in_stock: boolean;
            /**
             * Kind
             * @enum {string}
             */
            kind: "BIKE" | "ACCESSORY";
            /** Matched Variant Ids */
            matched_variant_ids: string[];
            /** Name */
            name: string;
            /** Price Max */
            price_max: number;
            /** Price Min */
            price_min: number;
            /** Primary Image */
            primary_image: string;
            /** Slug */
            slug: string;
            /** Variants */
            variants: components["schemas"]["PublicVariant"][];
        };
        /** CatalogPage */
        CatalogPage: {
            /** Items */
            items: components["schemas"]["CatalogItem"][];
            /** Page */
            page: number;
            /** Pages */
            pages: number;
            /** Total */
            total: number;
        };
        /** Category */
        Category: {
            /** Cover */
            cover: string | null;
            /** Description */
            description: string | null;
            /** Id */
            id: string;
            /** Image */
            image: string;
            /** Is Active */
            is_active: boolean;
            /**
             * Kind
             * @enum {string}
             */
            kind: "BIKE" | "ACCESSORY";
            /** Name */
            name: string;
            /** Parent Id */
            parent_id: string | null;
            /** Slug */
            slug: string;
            /** Sort Order */
            sort_order: number;
            /** Version */
            version: number;
        };
        /** CategoryCreate */
        CategoryCreate: {
            /** Cover */
            cover?: string | null;
            /**
             * Description
             * @default
             */
            description: string;
            /**
             * Is Active
             * @default true
             */
            is_active: boolean;
            /**
             * Kind
             * @enum {string}
             */
            kind: "BIKE" | "ACCESSORY";
            /** Name */
            name: string;
            /** Parent Id */
            parent_id?: string | null;
            /** Slug */
            slug: string;
            /**
             * Sort Order
             * @default 0
             */
            sort_order: number;
        };
        /** CategoryPatch */
        CategoryPatch: {
            /** Cover */
            cover?: string | null;
            /** Description */
            description?: string | null;
            /** Is Active */
            is_active?: boolean | null;
            /** Name */
            name?: string | null;
            /** Parent Id */
            parent_id?: string | null;
            /** Slug */
            slug?: string | null;
            /** Sort Order */
            sort_order?: number | null;
            /** Version */
            version: number;
        };
        /** ChangePasswordRequest */
        ChangePasswordRequest: {
            /** Confirm Password */
            confirm_password: string;
            /** Current Password */
            current_password?: string | null;
            /** New Password */
            new_password: string;
            /** New Username */
            new_username?: string | null;
            /** Otp Code */
            otp_code: string;
        };
        /** DefaultAddress */
        DefaultAddress: {
            /** Address Line */
            address_line: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Province Code */
            province_code: string;
            /** Province Name */
            province_name: string;
            /** Ward Code */
            ward_code: string;
            /** Ward Name */
            ward_name: string;
        };
        /** EmailRequest */
        EmailRequest: {
            /** Email */
            email: string;
        };
        /** FavoriteDTO */
        FavoriteDTO: {
            /** Color */
            color: string;
            /** Image */
            image: string;
            /** In Stock */
            in_stock: boolean;
            /** List Price */
            list_price: number;
            /** Product Name */
            product_name: string;
            /** Product Slug */
            product_slug: string;
            /** Size */
            size: string;
            /** Unit Price */
            unit_price: number;
            /** Variant Id */
            variant_id: string;
        };
        /** ForgotPasswordRequest */
        ForgotPasswordRequest: {
            /** Email */
            email: string;
        };
        /** HTTPValidationError */
        HTTPValidationError: {
            /** Detail */
            detail?: components["schemas"]["ValidationError"][];
        };
        /** HealthStatus */
        HealthStatus: {
            /**
             * Status
             * @enum {string}
             */
            status: "ok" | "unavailable";
        };
        /** ImageAssignment */
        ImageAssignment: {
            /**
             * Alt Text
             * @default
             */
            alt_text: string;
            /**
             * Asset Id
             * Format: uuid
             */
            asset_id: string;
            /**
             * Is Primary
             * @default false
             */
            is_primary: boolean;
            /**
             * Sort Order
             * @default 0
             */
            sort_order: number;
            /** Variant Id */
            variant_id?: string | null;
        };
        /** Inventory */
        Inventory: {
            /** Available */
            available: number;
            /** Id */
            id: string;
            /** On Hand */
            on_hand: number;
            /** Reserved */
            reserved: number;
            /** Version */
            version: number;
        };
        JsonValue: unknown;
        /** LoginRequest */
        LoginRequest: {
            /** Password */
            password: string;
            /** Username */
            username: string;
        };
        /** MediaURL */
        MediaURL: {
            /**
             * Expires At
             * Format: date-time
             */
            expires_at: string;
            /** Url */
            url: string;
        };
        /** OrderDTO */
        OrderDTO: {
            /** Cancel Eligible */
            cancel_eligible: boolean;
            /** Checkout Eligible */
            checkout_eligible: boolean;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /**
             * Currency
             * @default VND
             * @constant
             */
            currency: "VND";
            /** Email */
            email: string;
            /** History */
            history: components["schemas"]["OrderHistoryDTO"][];
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Items */
            items: components["schemas"]["OrderLineDTO"][];
            /** Number */
            number: string;
            /** Paid At */
            paid_at: string | null;
            /** Payment Deadline */
            payment_deadline: string;
            /**
             * Payment Method
             * @enum {string}
             */
            payment_method: "stripe" | "cod";
            /**
             * Payment Status
             * @enum {string}
             */
            payment_status: "CREATING" | "PENDING" | "PROCESSING" | "SUCCEEDED" | "FAILED" | "EXPIRED" | "CANCELLED" | "REVIEW_REQUIRED";
            recipient: components["schemas"]["RecipientDTO"];
            shipping_address: components["schemas"]["ShippingAddressDTO"];
            /** Shipping Fee */
            shipping_fee: number;
            /**
             * Status
             * @enum {string}
             */
            status: "PENDING_PAYMENT" | "CONFIRMED" | "PREPARING" | "SHIPPING" | "COMPLETED" | "CANCELLED" | "EXPIRED";
            /** Stripe Mode */
            stripe_mode: string | null;
            /** Subtotal */
            subtotal: number;
            /** Total */
            total: number;
        };
        /** OrderHistoryDTO */
        OrderHistoryDTO: {
            /**
             * At
             * Format: date-time
             */
            at: string;
            /**
             * Status
             * @enum {string}
             */
            status: "PENDING_PAYMENT" | "CONFIRMED" | "PREPARING" | "SHIPPING" | "COMPLETED" | "CANCELLED" | "EXPIRED";
        };
        /** OrderLineDTO */
        OrderLineDTO: {
            /** Color */
            color: string;
            /** Image */
            image: string;
            /** Line Total */
            line_total: number;
            /** Product Name */
            product_name: string;
            /** Product Slug */
            product_slug: string;
            /** Quantity */
            quantity: number;
            /** Size */
            size: string;
            /** Sku */
            sku: string;
            /** Unit Price */
            unit_price: number;
            /** Variant Id */
            variant_id: string;
        };
        /** OrderPageDTO */
        OrderPageDTO: {
            /** Items */
            items: components["schemas"]["OrderDTO"][];
            /** Page */
            page: number;
            /** Page Size */
            page_size: number;
            /** Total */
            total: number;
        };
        /** OtpRequest */
        OtpRequest: {
            /** Otp Code */
            otp_code: string;
        };
        /** Page[ProgramDTO] */
        Page_ProgramDTO_: {
            /** Items */
            items: components["schemas"]["ProgramDTO"][];
            /** Page */
            page: number;
            /** Page Size */
            page_size: number;
            /** Total */
            total: number;
        };
        /** Page[ReleaseDTO] */
        Page_ReleaseDTO_: {
            /** Items */
            items: components["schemas"]["ReleaseDTO"][];
            /** Page */
            page: number;
            /** Page Size */
            page_size: number;
            /** Total */
            total: number;
        };
        /** ProductCreate */
        ProductCreate: {
            /** Brand Id */
            brand_id?: string | null;
            /** Category Id */
            category_id: string;
            /**
             * Description
             * @default
             */
            description: string;
            /**
             * Kind
             * @enum {string}
             */
            kind: "BIKE" | "ACCESSORY";
            /** Model Name */
            model_name?: string | null;
            /** Model Year */
            model_year?: number | null;
            /** Name */
            name: string;
            /** Short Description */
            short_description?: string | null;
            /** Slug */
            slug: string;
            /** Specs */
            specs?: {
                [key: string]: components["schemas"]["JsonValue"];
            };
            /** Warranty Months */
            warranty_months?: number | null;
        };
        /** ProductPatch */
        ProductPatch: {
            /** Brand Id */
            brand_id?: string | null;
            /** Category Id */
            category_id?: string | null;
            /** Description */
            description?: string | null;
            /** Model Name */
            model_name?: string | null;
            /** Model Year */
            model_year?: number | null;
            /** Name */
            name?: string | null;
            /** Short Description */
            short_description?: string | null;
            /** Slug */
            slug?: string | null;
            /** Specs */
            specs?: {
                [key: string]: components["schemas"]["JsonValue"];
            } | null;
            /** Version */
            version: number;
            /** Warranty Months */
            warranty_months?: number | null;
        };
        /** ProgramDTO */
        ProgramDTO: {
            /** Archived At */
            archived_at: string | null;
            /**
             * Description
             * @default
             */
            description: string;
            /**
             * Discount Type
             * @enum {string}
             */
            discount_type: "FIXED" | "PERCENT";
            /** Discount Value */
            discount_value: number;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Max Discount Amount */
            max_discount_amount?: number | null;
            /**
             * Min Spend Amount
             * @default 0
             */
            min_spend_amount: number;
            /** Name */
            name: string;
            /** Scope Ids */
            scope_ids?: string[];
            /**
             * Scope Type
             * @default ALL
             * @enum {string}
             */
            scope_type: "ALL" | "CATEGORY" | "PRODUCT" | "VARIANT";
            /** Version */
            version: number;
        };
        /** ProgramInput */
        ProgramInput: {
            /**
             * Description
             * @default
             */
            description: string;
            /**
             * Discount Type
             * @enum {string}
             */
            discount_type: "FIXED" | "PERCENT";
            /** Discount Value */
            discount_value: number;
            /** Max Discount Amount */
            max_discount_amount?: number | null;
            /**
             * Min Spend Amount
             * @default 0
             */
            min_spend_amount: number;
            /** Name */
            name: string;
            /** Scope Ids */
            scope_ids?: string[];
            /**
             * Scope Type
             * @default ALL
             * @enum {string}
             */
            scope_type: "ALL" | "CATEGORY" | "PRODUCT" | "VARIANT";
        };
        /** ProgramPatch */
        ProgramPatch: {
            /** Archived */
            archived?: boolean | null;
            /** Description */
            description?: string | null;
            /** Discount Type */
            discount_type?: ("FIXED" | "PERCENT") | null;
            /** Discount Value */
            discount_value?: number | null;
            /** Max Discount Amount */
            max_discount_amount?: number | null;
            /** Min Spend Amount */
            min_spend_amount?: number | null;
            /** Name */
            name?: string | null;
            /** Scope Ids */
            scope_ids?: string[] | null;
            /** Scope Type */
            scope_type?: ("ALL" | "CATEGORY" | "PRODUCT" | "VARIANT") | null;
            /** Version */
            version: number;
        };
        /** PromotionDTO */
        PromotionDTO: {
            /** Applicable Variants */
            applicable_variants?: components["schemas"]["ScopeItem"][];
            /**
             * Applicable Variants Total
             * @default 0
             */
            applicable_variants_total: number;
            /**
             * Claimed By Me
             * @default false
             */
            claimed_by_me: boolean;
            /** Description */
            description: string;
            /**
             * Ends At
             * Format: date-time
             */
            ends_at: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Issued Count */
            issued_count: number;
            /** My Voucher Status */
            my_voucher_status?: ("AVAILABLE" | "HELD" | "USED" | "EXPIRED") | null;
            /** Program Name */
            program_name: string;
            /** Quota */
            quota: number;
            /** Remaining Quota */
            remaining_quota: number;
            rule: components["schemas"]["RuleDTO"];
            scope: components["schemas"]["ScopeDTO"];
            /**
             * Starts At
             * Format: date-time
             */
            starts_at: string;
            /** Title */
            title: string;
        };
        /** Province */
        Province: {
            /** Code */
            code: string;
            /** Name */
            name: string;
            /** Wards */
            wards: components["schemas"]["Ward"][];
        };
        /** PublicBrand */
        PublicBrand: {
            /** Country */
            country: string | null;
            /** Id */
            id: string;
            /** Image */
            image: string;
            /** Name */
            name: string;
            /** Slug */
            slug: string;
        };
        /** PublicCategory */
        PublicCategory: {
            /** Id */
            id: string;
            /** Image */
            image: string;
            /**
             * Kind
             * @enum {string}
             */
            kind: "BIKE" | "ACCESSORY";
            /** Name */
            name: string;
            /** Parent Id */
            parent_id: string | null;
            /** Slug */
            slug: string;
            /** Sort Order */
            sort_order: number;
        };
        /** PublicVariant */
        PublicVariant: {
            /** Color */
            color: string;
            /** Id */
            id: string;
            /** Image */
            image: string;
            /** In Stock */
            in_stock: boolean;
            /** List Price */
            list_price: number;
            option_values: components["schemas"]["JsonValue"];
            /** Public Release Ids */
            public_release_ids?: string[];
            /** Size */
            size: string;
            /** Sku */
            sku: string;
            specs: components["schemas"]["JsonValue"];
        };
        /** PublishInput */
        PublishInput: {
            audience_filter?: components["schemas"]["AudienceInput"] | null;
            /** Customer Ids */
            customer_ids?: string[];
            /** Version */
            version: number;
        };
        /** RecipientDTO */
        RecipientDTO: {
            /** Full Name */
            full_name: string;
            /** Phone */
            phone: string;
        };
        /** RegisterRequest */
        RegisterRequest: {
            /** Confirm Password */
            confirm_password: string;
            /** Email */
            email: string;
            /** Otp Code */
            otp_code: string;
            /** Password */
            password: string;
            /** Username */
            username: string;
        };
        /** ReleaseDTO */
        ReleaseDTO: {
            /** Assigned Staff Id */
            assigned_staff_id: string | null;
            /**
             * Channel
             * @enum {string}
             */
            channel: "PUBLIC" | "TARGETED";
            /**
             * Ends At
             * Format: date-time
             */
            ends_at: string;
            /**
             * Expired Count
             * @default 0
             */
            expired_count: number;
            /**
             * Held Count
             * @default 0
             */
            held_count: number;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Issued Count */
            issued_count: number;
            /**
             * Program Id
             * Format: uuid
             */
            program_id: string;
            /** Quota */
            quota: number;
            /** Recipients */
            recipients?: {
                [key: string]: unknown;
            }[];
            /** Rule Snapshot */
            rule_snapshot: {
                [key: string]: unknown;
            };
            /** Scope Snapshot */
            scope_snapshot: {
                [key: string]: unknown;
            };
            /**
             * Starts At
             * Format: date-time
             */
            starts_at: string;
            /**
             * Status
             * @enum {string}
             */
            status: "DRAFT" | "SCHEDULED" | "ACTIVE" | "PAUSED" | "ENDED";
            /** Title */
            title: string;
            /**
             * Used Count
             * @default 0
             */
            used_count: number;
            /** Version */
            version: number;
        };
        /** ReleaseInput */
        ReleaseInput: {
            /** Assigned Staff Id */
            assigned_staff_id?: string | null;
            /**
             * Channel
             * @enum {string}
             */
            channel: "PUBLIC" | "TARGETED";
            /**
             * Ends At
             * Format: date-time
             */
            ends_at: string;
            /** Quota */
            quota: number;
            /**
             * Starts At
             * Format: date-time
             */
            starts_at: string;
            /** Title */
            title: string;
        };
        /** ReleasePatch */
        ReleasePatch: {
            /** Assigned Staff Id */
            assigned_staff_id?: string | null;
            /** Channel */
            channel?: ("PUBLIC" | "TARGETED") | null;
            /** Ends At */
            ends_at?: string | null;
            /** Quota */
            quota?: number | null;
            /** Starts At */
            starts_at?: string | null;
            /** Title */
            title?: string | null;
            /** Version */
            version: number;
        };
        /** ReplaceImages */
        ReplaceImages: {
            /** Images */
            images: components["schemas"]["ImageAssignment"][];
            /** Version */
            version: number;
        };
        /** ResetPasswordRequest */
        ResetPasswordRequest: {
            /** Confirm Password */
            confirm_password: string;
            /** New Password */
            new_password: string;
            /** Token */
            token: string;
        };
        /** Revision */
        Revision: {
            /** Version */
            version: number;
        };
        /** RuleDTO */
        RuleDTO: {
            /**
             * Discount Type
             * @enum {string}
             */
            discount_type: "FIXED" | "PERCENT";
            /** Discount Value */
            discount_value: number;
            /** Max Discount Amount */
            max_discount_amount: number | null;
            /** Min Spend Amount */
            min_spend_amount: number;
        };
        /** ScopeDTO */
        ScopeDTO: {
            /** Items */
            items: components["schemas"]["ScopeItem"][];
            /** Scope Ids */
            scope_ids: string[];
            /**
             * Scope Type
             * @enum {string}
             */
            scope_type: "ALL" | "CATEGORY" | "PRODUCT" | "VARIANT";
        };
        /** ScopeItem */
        ScopeItem: {
            /** Id */
            id: string;
            /** Name */
            name: string;
        };
        /** ShippingAddressDTO */
        ShippingAddressDTO: {
            /**
             * Country
             * @default VN
             * @constant
             */
            country: "VN";
            /**
             * Province
             * @default
             */
            province: string;
            /** Street Address */
            street_address: string;
            /**
             * Ward
             * @default
             */
            ward: string;
        };
        /** StockAdjustment */
        StockAdjustment: {
            /** Delta On Hand */
            delta_on_hand: number;
            /** Idempotency Key */
            idempotency_key: string;
            /** Reason */
            reason: string;
        };
        /** TransitionInput */
        TransitionInput: {
            /** Reason */
            reason: string;
            /** Version */
            version: number;
        };
        /** UpdateMeRequest */
        UpdateMeRequest: {
            /** Email */
            email?: string | null;
            /** Full Name */
            full_name?: string | null;
            /** Phone */
            phone?: string | null;
        };
        /** UserMe */
        UserMe: {
            /** Avatar Url */
            avatar_url: string | null;
            default_address: components["schemas"]["DefaultAddress"] | null;
            /** Email */
            email: string | null;
            /** Email Verified */
            email_verified: boolean;
            /** Full Name */
            full_name: string | null;
            /** Has Password */
            has_password: boolean;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Linked Providers */
            linked_providers: ("google" | "facebook")[];
            /** Phone */
            phone: string;
            /**
             * Role
             * @enum {string}
             */
            role: "CUSTOMER" | "STAFF" | "ADMIN";
            /**
             * Status
             * @enum {string}
             */
            status: "ACTIVE" | "SUSPENDED";
            /** Username */
            username: string;
        };
        /** ValidateInput */
        ValidateInput: {
            /** Items */
            items: components["schemas"]["BasketItem"][];
            /**
             * Voucher Id
             * Format: uuid
             */
            voucher_id: string;
        };
        /** ValidationDTO */
        ValidationDTO: {
            /**
             * Discount Amount
             * @default 0
             */
            discount_amount: number;
            /** Eligible */
            eligible: boolean;
            /**
             * Eligible Subtotal
             * @default 0
             */
            eligible_subtotal: number;
            /** Reason */
            reason?: string | null;
        };
        /** ValidationError */
        ValidationError: {
            /** Context */
            ctx?: Record<string, never>;
            /** Input */
            input?: unknown;
            /** Location */
            loc: (string | number)[];
            /** Message */
            msg: string;
            /** Error Type */
            type: string;
        };
        /** VariantCreate */
        VariantCreate: {
            /**
             * Color
             * @default
             */
            color: string;
            /** List Price */
            list_price: number;
            /** Option Values */
            option_values?: {
                [key: string]: components["schemas"]["JsonValue"];
            };
            /**
             * Size
             * @default
             */
            size: string;
            /** Sku */
            sku: string;
            /** Specs */
            specs?: {
                [key: string]: components["schemas"]["JsonValue"];
            };
            /**
             * Status
             * @default ACTIVE
             * @enum {string}
             */
            status: "ACTIVE" | "HIDDEN" | "DISCONTINUED";
        };
        /** VariantPatch */
        VariantPatch: {
            /** Color */
            color?: string | null;
            /** List Price */
            list_price?: number | null;
            /** Option Values */
            option_values?: {
                [key: string]: components["schemas"]["JsonValue"];
            } | null;
            /** Size */
            size?: string | null;
            /** Sku */
            sku?: string | null;
            /** Specs */
            specs?: {
                [key: string]: components["schemas"]["JsonValue"];
            } | null;
            /** Status */
            status?: ("ACTIVE" | "HIDDEN" | "DISCONTINUED") | null;
            /** Version */
            version: number;
        };
        /** WalletVoucherDTO */
        WalletVoucherDTO: {
            /**
             * Channel
             * @enum {string}
             */
            channel: "PUBLIC" | "TARGETED";
            /**
             * Expires At
             * Format: date-time
             */
            expires_at: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Order Id */
            order_id?: string | null;
            /**
             * Release Id
             * Format: uuid
             */
            release_id: string;
            rule: components["schemas"]["RuleDTO"];
            scope: components["schemas"]["ScopeDTO"];
            /**
             * Starts At
             * Format: date-time
             */
            starts_at: string;
            /**
             * Status
             * @enum {string}
             */
            status: "AVAILABLE" | "HELD" | "USED" | "EXPIRED";
            /** Title */
            title: string;
        };
        /** Ward */
        Ward: {
            /** Code */
            code: string;
            /** Name */
            name: string;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    admin_brands_api_v1_admin_brands_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Brand"][];
                };
            };
        };
    };
    create_brand_api_v1_admin_brands_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BrandCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Brand"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_brand_api_v1_admin_brands__id__patch: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BrandPatch"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Brand"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    admin_categories_api_v1_admin_categories_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Category"][];
                };
            };
        };
    };
    create_category_api_v1_admin_categories_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CategoryCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Category"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_category_api_v1_admin_categories__id__patch: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CategoryPatch"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Category"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    admin_products_api_v1_admin_products_get: {
        parameters: {
            query?: {
                q?: string | null;
                kind?: ("BIKE" | "ACCESSORY") | null;
                status?: ("DRAFT" | "ACTIVE" | "HIDDEN" | "DISCONTINUED") | null;
                category_id?: string | null;
                brand_id?: string | null;
                page?: number;
                page_size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminPage"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    create_product_api_v1_admin_products_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProductCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminProduct"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    admin_product_api_v1_admin_products__id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminProduct"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_product_api_v1_admin_products__id__patch: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProductPatch"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminProduct"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    discontinue_api_v1_admin_products__id__discontinue_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Revision"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminProduct"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    hide_api_v1_admin_products__id__hide_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Revision"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminProduct"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    replace_images_api_v1_admin_products__id__images_put: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReplaceImages"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminProduct"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    publish_api_v1_admin_products__id__publish_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Revision"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminProduct"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    create_variant_api_v1_admin_products__id__variants_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VariantCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminVariant"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_variant_api_v1_admin_variants__id__patch: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VariantPatch"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminVariant"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    adjust_stock_api_v1_admin_variants__id__stock_adjustments_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StockAdjustment"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Inventory"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    programs_api_v1_admin_voucher_programs_get: {
        parameters: {
            query?: {
                archived?: boolean | null;
                q?: string;
                page?: number;
                page_size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Page_ProgramDTO_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    create_program_api_v1_admin_voucher_programs_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProgramInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProgramDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    program_api_v1_admin_voucher_programs__program_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                program_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProgramDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_program_api_v1_admin_voucher_programs__program_id__patch: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                program_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProgramPatch"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProgramDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    create_release_api_v1_admin_voucher_programs__program_id__releases_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                program_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReleaseInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReleaseDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    releases_api_v1_admin_voucher_releases_get: {
        parameters: {
            query?: {
                channel?: ("PUBLIC" | "TARGETED") | null;
                status?: ("DRAFT" | "SCHEDULED" | "ACTIVE" | "PAUSED" | "ENDED") | null;
                program_id?: string | null;
                page?: number;
                page_size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Page_ReleaseDTO_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    release_api_v1_admin_voucher_releases__release_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                release_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReleaseDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_release_api_v1_admin_voucher_releases__release_id__patch: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                release_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReleasePatch"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReleaseDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    assignment_api_v1_admin_voucher_releases__release_id__assignment_patch: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                release_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AssignmentInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReleaseDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    preview_api_v1_admin_voucher_releases__release_id__audience_preview_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                release_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AudienceInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AudiencePreviewDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    end_api_v1_admin_voucher_releases__release_id__end_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                release_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TransitionInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReleaseDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    publish_api_v1_admin_voucher_releases__release_id__publish_post: {
        parameters: {
            query?: never;
            header: {
                "idempotency-key": string;
                "x-requested-with"?: string | null;
            };
            path: {
                release_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PublishInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReleaseDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    resume_api_v1_admin_voucher_releases__release_id__resume_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                release_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TransitionInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReleaseDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    login: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LoginRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserMe"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    logout: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    forgotPassword: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ForgotPasswordRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuthMessage"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    resetPassword: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ResetPasswordRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuthMessage"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    getAuthProviders: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuthProvidersResponse"];
                };
            };
        };
    };
    register: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RegisterRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserMe"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    sendRegistrationOtp: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EmailRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuthMessage"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    startOAuth: {
        parameters: {
            query?: {
                intent?: "login" | "register" | "link";
                return_to?: string | null;
            };
            header?: never;
            path: {
                provider: "google" | "facebook";
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            302: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    oauthCallback: {
        parameters: {
            query?: {
                code?: string | null;
                state?: string | null;
                error?: string | null;
            };
            header?: never;
            path: {
                provider: "google" | "facebook";
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            302: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    brands_api_v1_brands_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicBrand"][];
                };
            };
        };
    };
    categories_api_v1_categories_get: {
        parameters: {
            query?: {
                kind?: ("BIKE" | "ACCESSORY") | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicCategory"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    getLiveness: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HealthStatus"];
                };
            };
        };
    };
    getReadiness: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HealthStatus"];
                };
            };
            /** @description Service Unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HealthStatus"];
                };
            };
        };
    };
    locations_api_v1_locations_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Province"][];
                };
            };
        };
    };
    getMe: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserMe"];
                };
            };
        };
    };
    updateMe: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateMeRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserMe"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    addresses_api_v1_me_addresses_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AddressDTO"][];
                };
            };
        };
    };
    create_address_api_v1_me_addresses_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddressInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AddressDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_address_api_v1_me_addresses__address_id__put: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                address_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddressInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AddressDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_address_api_v1_me_addresses__address_id__delete: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                address_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    default_address_api_v1_me_addresses__address_id__default_put: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                address_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AddressDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    sendEmailVerification: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuthMessage"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    verifyEmail: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["OtpRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserMe"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    favorites_api_v1_me_favorites_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FavoriteDTO"][];
                };
            };
        };
    };
    save_favorite_api_v1_me_favorites__variant_id__post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                variant_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_favorite_api_v1_me_favorites__variant_id__delete: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                variant_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    changePassword: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ChangePasswordRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserMe"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    sendPasswordOtp: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuthMessage"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    unlinkSocial: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                provider: "google" | "facebook";
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserMe"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    wallet_api_v1_me_vouchers_get: {
        parameters: {
            query?: {
                status?: ("AVAILABLE" | "HELD" | "USED" | "EXPIRED") | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WalletVoucherDTO"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    catalog_media_api_v1_media__asset_id__url_get: {
        parameters: {
            query?: {
                redirect?: boolean;
            };
            header?: never;
            path: {
                asset_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MediaURL"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    operations_api_v1_operations_voucher_releases_get: {
        parameters: {
            query?: {
                channel?: ("PUBLIC" | "TARGETED") | null;
                status?: ("DRAFT" | "SCHEDULED" | "ACTIVE" | "PAUSED" | "ENDED") | null;
                program_id?: string | null;
                page?: number;
                page_size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Page_ReleaseDTO_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    operation_api_v1_operations_voucher_releases__release_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                release_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReleaseDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    pause_api_v1_operations_voucher_releases__release_id__pause_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                release_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TransitionInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReleaseDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_orders_api_v1_orders_get: {
        parameters: {
            query?: {
                status?: ("PENDING_PAYMENT" | "CONFIRMED" | "PREPARING" | "SHIPPING" | "COMPLETED" | "CANCELLED" | "EXPIRED") | null;
                q?: string;
                page?: number;
                page_size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderPageDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_order_api_v1_orders__order_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                order_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    cancel_order_api_v1_orders__order_id__cancel_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                order_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    products_api_v1_products_get: {
        parameters: {
            query?: {
                q?: string | null;
                kind?: ("BIKE" | "ACCESSORY") | null;
                category_id?: string | null;
                brand_id?: string | null;
                price_min?: number | null;
                price_max?: number | null;
                in_stock?: boolean | null;
                color?: string | null;
                size?: string | null;
                has_voucher?: boolean | null;
                release_id?: string | null;
                sort?: "newest" | "price_asc" | "price_desc" | "name_asc";
                page?: number;
                page_size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CatalogPage"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    product_api_v1_products__slug__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CatalogDetail"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    promotions_api_v1_promotions_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PromotionDTO"][];
                };
            };
        };
    };
    promotion_api_v1_promotions__release_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                release_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PromotionDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    claim_api_v1_promotions__release_id__claim_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                release_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WalletVoucherDTO"];
                };
            };
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WalletVoucherDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    variants_api_v1_variants_get: {
        parameters: {
            query: {
                variant_id: string[];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CatalogItem"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    validate_api_v1_vouchers_validate_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ValidateInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ValidationDTO"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
}

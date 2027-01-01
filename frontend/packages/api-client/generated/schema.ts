// Generated from contracts/openapi/openapi.json. Do not edit.

export interface paths {
    "/api/v1/admin/audit-logs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Admin Audit Logs */
        get: operations["admin_audit_logs_api_v1_admin_audit_logs_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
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
    "/api/v1/admin/chat": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Admin Chat */
        post: operations["admin_chat_api_v1_admin_chat_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/chat/sessions/{session_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Admin History */
        get: operations["admin_history_api_v1_admin_chat_sessions__session_id__get"];
        put?: never;
        post?: never;
        /** Archive Admin */
        delete: operations["archive_admin_api_v1_admin_chat_sessions__session_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/customers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Customers */
        get: operations["list_customers_api_v1_admin_customers_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/customers/{customer_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Customer */
        get: operations["get_customer_api_v1_admin_customers__customer_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update Customer Status */
        patch: operations["update_customer_status_api_v1_admin_customers__customer_id__patch"];
        trace?: never;
    };
    "/api/v1/admin/customers/{customer_id}/orders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Customer Orders */
        get: operations["customer_orders_api_v1_admin_customers__customer_id__orders_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/email-outbox": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Deliveries */
        get: operations["deliveries_api_v1_admin_email_outbox_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/email-outbox/{delivery_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Delivery */
        get: operations["delivery_api_v1_admin_email_outbox__delivery_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/email-outbox/{delivery_id}/attempts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Attempts */
        get: operations["attempts_api_v1_admin_email_outbox__delivery_id__attempts_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/email-outbox/{delivery_id}/retry": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Retry */
        post: operations["retry_api_v1_admin_email_outbox__delivery_id__retry_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/inventory/movements": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Admin List Movements */
        get: operations["admin_list_movements_api_v1_admin_inventory_movements_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/inventory/stocktakes/{stocktake_id}/review": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Review Stocktake
         * @description Admin duyệt trọn phiếu hoặc từ chối kèm lý do.
         */
        post: operations["review_stocktake_api_v1_admin_inventory_stocktakes__stocktake_id__review_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/issues": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Admin List Issues */
        get: operations["admin_list_issues_api_v1_admin_issues_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/issues/{issue_id}": {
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
        /** Admin Update Issue */
        patch: operations["admin_update_issue_api_v1_admin_issues__issue_id__patch"];
        trace?: never;
    };
    "/api/v1/admin/orders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Admin List Orders */
        get: operations["admin_list_orders_api_v1_admin_orders_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/orders/{order_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Admin Get Order */
        get: operations["admin_get_order_api_v1_admin_orders__order_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/orders/{order_id}/assignment": {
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
        /** Admin Assign Order */
        patch: operations["admin_assign_order_api_v1_admin_orders__order_id__assignment_patch"];
        trace?: never;
    };
    "/api/v1/admin/orders/{order_id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Admin Cancel Order */
        post: operations["admin_cancel_order_api_v1_admin_orders__order_id__cancel_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/orders/{order_id}/cod-confirmation": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Confirm Cod */
        post: operations["confirm_cod_api_v1_admin_orders__order_id__cod_confirmation_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/orders/{order_id}/delivery-failures": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Delivery Failure */
        post: operations["delivery_failure_api_v1_admin_orders__order_id__delivery_failures_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/orders/{order_id}/return-inspection": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Inspect Return */
        post: operations["inspect_return_api_v1_admin_orders__order_id__return_inspection_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/orders/{order_id}/transitions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Admin Transition Order */
        post: operations["admin_transition_order_api_v1_admin_orders__order_id__transitions_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/payments/{payment_id}/reconcile": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Admin Reconcile Payment */
        post: operations["admin_reconcile_payment_api_v1_admin_payments__payment_id__reconcile_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/payments/{payment_id}/refund": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Refund Payment */
        post: operations["refund_payment_api_v1_admin_payments__payment_id__refund_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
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
    "/api/v1/admin/reports/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Export Admin Report */
        get: operations["export_admin_report_api_v1_admin_reports_export_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/reports/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Admin Report Summary */
        get: operations["admin_report_summary_api_v1_admin_reports_summary_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/staff": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Staff */
        get: operations["list_staff_api_v1_admin_staff_get"];
        put?: never;
        /** Create Staff */
        post: operations["create_staff_api_v1_admin_staff_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/staff/{staff_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Staff */
        get: operations["get_staff_api_v1_admin_staff__staff_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update Staff Status */
        patch: operations["update_staff_status_api_v1_admin_staff__staff_id__patch"];
        trace?: never;
    };
    "/api/v1/admin/staff/{staff_id}/invitations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Resend Staff Invitation */
        post: operations["resend_staff_invitation_api_v1_admin_staff__staff_id__invitations_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/support/conversations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listing
         * @description Supply page or page_size for counts and paging. Omit both for legacy clients.
         */
        get: operations["listing_api_v1_admin_support_conversations_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/support/conversations/{key}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Detail */
        get: operations["detail_api_v1_admin_support_conversations__key__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/support/conversations/{key}/assignment": {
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
        /** Assign */
        patch: operations["assign_api_v1_admin_support_conversations__key__assignment_patch"];
        trace?: never;
    };
    "/api/v1/admin/support/conversations/{key}/messages": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Messages */
        get: operations["messages_api_v1_admin_support_conversations__key__messages_get"];
        put?: never;
        post?: never;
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
    "/api/v1/admin/voucher-releases/{release_id}/recipients": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Admin Recipients */
        get: operations["admin_recipients_api_v1_admin_voucher_releases__release_id__recipients_get"];
        put?: never;
        post?: never;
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
    "/api/v1/chat": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** User Chat */
        post: operations["user_chat_api_v1_chat_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/chat/guest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Prepare Guest */
        post: operations["prepare_guest_api_v1_chat_guest_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/chat/sessions/{session_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** User History */
        get: operations["user_history_api_v1_chat_sessions__session_id__get"];
        put?: never;
        post?: never;
        /** Archive User */
        delete: operations["archive_user_api_v1_chat_sessions__session_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/checkout/quote": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Checkout Quote */
        post: operations["checkout_quote_api_v1_checkout_quote_post"];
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
    "/api/v1/internal/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Internal Login */
        post: operations["internalLogin"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/internal/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Internal Logout */
        post: operations["internalLogout"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/internal/auth/password/forgot": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Internal Forgot Password */
        post: operations["internalForgotPassword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/internal/auth/password/reset": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Internal Reset Password */
        post: operations["internalResetPassword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/internal/auth/staff/activate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Activate Staff Internal */
        post: operations["activate_staff_internal_api_v1_internal_auth_staff_activate_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/internal/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Internal Me */
        get: operations["getInternalMe"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/internal/me/password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Change Internal Password */
        post: operations["changeInternalPassword"];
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
    "/api/v1/me/avatar": {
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
        /** Update Avatar */
        patch: operations["updateMyAvatar"];
        trace?: never;
    };
    "/api/v1/me/cart": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Cart */
        get: operations["get_cart_api_v1_me_cart_get"];
        put?: never;
        post?: never;
        /** Clear Cart */
        delete: operations["clear_cart_api_v1_me_cart_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/cart/items": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Add Item */
        post: operations["add_item_api_v1_me_cart_items_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/cart/items/{variant_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete Item */
        delete: operations["delete_item_api_v1_me_cart_items__variant_id__delete"];
        options?: never;
        head?: never;
        /** Change Item */
        patch: operations["change_item_api_v1_me_cart_items__variant_id__patch"];
        trace?: never;
    };
    "/api/v1/me/cart/merge": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Merge Cart */
        post: operations["merge_cart_api_v1_me_cart_merge_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/cart/selection": {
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
        /** Select Items */
        patch: operations["select_items_api_v1_me_cart_selection_patch"];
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
    "/api/v1/me/notifications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Inbox */
        get: operations["inbox_api_v1_me_notifications_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/notifications/{notification_id}": {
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
        /** Mark Read */
        patch: operations["mark_read_api_v1_me_notifications__notification_id__patch"];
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
    "/api/v1/media": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Upload Media */
        post: operations["upload_media_api_v1_media_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/media/{asset_id}/raw": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Media Raw */
        get: operations["get_media_raw_api_v1_media__asset_id__raw_get"];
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
        /** Get Media Url */
        get: operations["get_media_url_api_v1_media__asset_id__url_get"];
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
    "/api/v1/operations/voucher-releases/{release_id}/deliveries/{delivery_id}/retry": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Retry Voucher Delivery */
        post: operations["retry_voucher_delivery_api_v1_operations_voucher_releases__release_id__deliveries__delivery_id__retry_post"];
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
    "/api/v1/operations/voucher-releases/{release_id}/recipients": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Operation Recipients */
        get: operations["operation_recipients_api_v1_operations_voucher_releases__release_id__recipients_get"];
        put?: never;
        post?: never;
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
        /** List My Orders */
        get: operations["list_my_orders_api_v1_orders_get"];
        put?: never;
        /** Create Order */
        post: operations["create_order_api_v1_orders_post"];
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
        /** Get My Order */
        get: operations["get_my_order_api_v1_orders__order_id__get"];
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
        /** Cancel My Order */
        post: operations["cancel_my_order_api_v1_orders__order_id__cancel_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/orders/{order_id}/checkout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Start Order Checkout */
        post: operations["start_order_checkout_api_v1_orders__order_id__checkout_post"];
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
    "/api/v1/staff/inventory": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Staff List Inventory
         * @description Keep the original array response for the existing Backoffice inventory panel.
         */
        get: operations["staff_list_inventory_api_v1_staff_inventory_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/staff/inventory/stocktakes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Stocktakes
         * @description Staff xem phiếu của mình. Admin xem toàn kho.
         */
        get: operations["list_stocktakes_api_v1_staff_inventory_stocktakes_get"];
        put?: never;
        /**
         * Submit Stocktake
         * @description Chỉ Staff được gửi phiếu. Chưa thay đổi số lượng tồn.
         */
        post: operations["submit_stocktake_api_v1_staff_inventory_stocktakes_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/staff/inventory/stocktakes/{stocktake_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Stocktake */
        get: operations["get_stocktake_api_v1_staff_inventory_stocktakes__stocktake_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/staff/inventory/{variant_id}/count-preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Preview Stock Count */
        get: operations["preview_stock_count_api_v1_staff_inventory__variant_id__count_preview_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/staff/inventory/{variant_id}/issues": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Staff Report Inventory Issue */
        post: operations["staff_report_inventory_issue_api_v1_staff_inventory__variant_id__issues_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/staff/inventory/{variant_id}/reservations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Staff List Reservations */
        get: operations["staff_list_reservations_api_v1_staff_inventory__variant_id__reservations_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/staff/orders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Staff List Orders */
        get: operations["staff_list_orders_api_v1_staff_orders_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/staff/orders/{order_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Staff Get Order */
        get: operations["staff_get_order_api_v1_staff_orders__order_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/staff/orders/{order_id}/issues": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Staff Report Order Issue */
        post: operations["staff_report_order_issue_api_v1_staff_orders__order_id__issues_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/staff/orders/{order_id}/transitions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Staff Transition Order */
        post: operations["staff_transition_order_api_v1_staff_orders__order_id__transitions_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/staff/support/conversations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listing
         * @description Supply page or page_size for counts and paging. Omit both for legacy clients.
         */
        get: operations["listing_api_v1_staff_support_conversations_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/staff/support/conversations/{key}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Detail */
        get: operations["detail_api_v1_staff_support_conversations__key__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/staff/support/conversations/{key}/accept": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Accept */
        post: operations["accept_api_v1_staff_support_conversations__key__accept_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/staff/support/conversations/{key}/close": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Close */
        post: operations["close_api_v1_staff_support_conversations__key__close_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/staff/support/conversations/{key}/messages": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Messages */
        get: operations["messages_api_v1_staff_support_conversations__key__messages_get"];
        put?: never;
        /** Send */
        post: operations["send_api_v1_staff_support_conversations__key__messages_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/staff/support/conversations/{key}/read": {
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
        /** Read */
        patch: operations["read_api_v1_staff_support_conversations__key__read_patch"];
        trace?: never;
    };
    "/api/v1/support/conversations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listing
         * @description Supply page or page_size for counts and paging. Omit both for legacy clients.
         */
        get: operations["listing_api_v1_support_conversations_get"];
        put?: never;
        /** Start */
        post: operations["start_api_v1_support_conversations_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/support/conversations/{key}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Detail */
        get: operations["detail_api_v1_support_conversations__key__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/support/conversations/{key}/close": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Close */
        post: operations["close_api_v1_support_conversations__key__close_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/support/conversations/{key}/messages": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Messages */
        get: operations["messages_api_v1_support_conversations__key__messages_get"];
        put?: never;
        /** Send */
        post: operations["send_api_v1_support_conversations__key__messages_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/support/conversations/{key}/read": {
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
        /** Read */
        patch: operations["read_api_v1_support_conversations__key__read_patch"];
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
        /** ActivateStaffRequest */
        ActivateStaffRequest: {
            /** Confirm Password */
            confirm_password: string;
            /** Password */
            password: string;
            /** Token */
            token: string;
        };
        /** AddItem */
        AddItem: {
            /** Quantity */
            quantity: number;
            /** Variant Id */
            variant_id: string;
        };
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
            /** Recipient Name */
            recipient_name?: string | null;
            /** Recipient Phone */
            recipient_phone?: string | null;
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
            /** Recipient Name */
            recipient_name?: string | null;
            /** Recipient Phone */
            recipient_phone?: string | null;
            /** Ward Code */
            ward_code: string;
        };
        /** AdminChatRequest */
        AdminChatRequest: {
            /** Message */
            message: string;
            report?: components["schemas"]["ReportQuery"] | null;
            /** Request Id */
            request_id?: string | null;
            /** Session Id */
            session_id?: string | null;
        };
        /**
         * AdminCustomerDTO
         * @description Chỉ dữ liệu phục vụ quản lý, không có thông tin xác thực.
         */
        AdminCustomerDTO: {
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Customer Code */
            customer_code: string;
            /** Email */
            email: string | null;
            /** Email Verified */
            email_verified: boolean;
            /** Full Name */
            full_name: string | null;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Last Login At */
            last_login_at: string | null;
            /** Phone */
            phone: string | null;
            /**
             * Status
             * @enum {string}
             */
            status: "ACTIVE" | "SUSPENDED" | "REVOKED";
            /** Username */
            username: string | null;
            /** Version */
            version: number;
        };
        /** AdminCustomerPageDTO */
        AdminCustomerPageDTO: {
            /** Items */
            items: components["schemas"]["AdminCustomerDTO"][];
            /** Page */
            page: number;
            /** Page Size */
            page_size: number;
            /** Total */
            total: number;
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
        /** AdminOrderDTO */
        AdminOrderDTO: {
            /** Assigned Staff Id */
            assigned_staff_id: string | null;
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
             */
            currency: string;
            /**
             * Customer Id
             * Format: uuid
             */
            customer_id: string;
            deliveries?: components["schemas"]["Page_DeliveryDTO_"] | null;
            /**
             * Discount Amount
             * @default 0
             */
            discount_amount: number;
            /** Email */
            email: string;
            /** History */
            history: components["schemas"]["InternalHistoryDTO"][];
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
            payment_status: "CREATING" | "PENDING" | "PROCESSING" | "SUCCEEDED" | "REFUNDED" | "FAILED" | "EXPIRED" | "CANCELLED" | "REVIEW_REQUIRED";
            /** Payments */
            payments: components["schemas"]["PaymentAttemptDTO"][];
            recipient: components["schemas"]["app__modules__orders__schemas__RecipientDTO"];
            /** Refunds */
            refunds?: components["schemas"]["RefundDTO"][];
            /** Settled Payment Id */
            settled_payment_id: string | null;
            shipping_address: components["schemas"]["ShippingAddressDTO"];
            /** Shipping Fee */
            shipping_fee: number;
            /**
             * Status
             * @enum {string}
             */
            status: "PENDING_PAYMENT" | "CONFIRMED" | "PREPARING" | "SHIPPING" | "COMPLETED" | "RETURNED" | "CANCELLED" | "EXPIRED";
            /** Stripe Mode */
            stripe_mode: ("mock" | "test") | null;
            /** Subtotal */
            subtotal: number;
            /** Total */
            total: number;
            /**
             * Version
             * @default 1
             */
            version: number;
            /** Voucher Snapshot */
            voucher_snapshot: {
                [key: string]: unknown;
            } | null;
        };
        /** AdminOrderPageDTO */
        AdminOrderPageDTO: {
            /** Items */
            items: components["schemas"]["AdminOrderDTO"][];
            /** Page */
            page: number;
            /** Page Size */
            page_size: number;
            /** Total */
            total: number;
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
            category: string | null;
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
            /** Product Code */
            product_code: string;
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
        /** AdminSummaryDTO */
        AdminSummaryDTO: {
            /** Active Products */
            active_products: number;
            /** Active Voucher Releases */
            active_voucher_releases: number;
            /**
             * As Of
             * Format: date-time
             */
            as_of: string;
            /** Cancellation Rate Pct */
            cancellation_rate_pct: number | null;
            /** Cancelled Orders */
            cancelled_orders: number;
            /** Customer Count */
            customer_count: number;
            /** Discount Vnd */
            discount_vnd: number;
            filters: components["schemas"]["ReportQuery"];
            /** Issued Vouchers */
            issued_vouchers: number;
            /** Low Stock Items */
            low_stock_items: components["schemas"]["StockAvailabilityDTO"][];
            /** Low Stock Skus */
            low_stock_skus: number;
            /** Open Issues */
            open_issues: number;
            /** Orders By Status */
            orders_by_status: {
                [key: string]: number;
            };
            /** Out Of Stock Skus */
            out_of_stock_skus: number;
            /** Paid Orders */
            paid_orders: number;
            /** Paid Revenue Vnd */
            paid_revenue_vnd: number;
            /** Paid Voucher Discount Vnd */
            paid_voucher_discount_vnd: number;
            /** Revenue By Method */
            revenue_by_method: components["schemas"]["RevenueDTO"][];
            /** Revenue Series */
            revenue_series: components["schemas"]["RevenueBucketDTO"][];
            /** Shipping Vnd */
            shipping_vnd: number;
            /** Staff Count */
            staff_count: number;
            /** Staff Performance */
            staff_performance: components["schemas"]["StaffPerformanceDTO"][];
            /** Subtotal Vnd */
            subtotal_vnd: number;
            /** Timezone */
            timezone: string;
            /** Top Products */
            top_products: components["schemas"]["TopProductDTO"][];
            /** Total Brands */
            total_brands: number;
            /** Total Categories */
            total_categories: number;
            /** Total On Hand */
            total_on_hand: number;
            /** Total Orders */
            total_orders: number;
            /** Total Products */
            total_products: number;
            /** Total Reserved */
            total_reserved: number;
            /** Total Variants */
            total_variants: number;
            /** Used Vouchers */
            used_vouchers: number;
            /** Voucher Performance */
            voucher_performance: components["schemas"]["VoucherReportDTO"][];
        };
        /** AdminVariant */
        AdminVariant: {
            /** Available */
            available: number;
            /** Barcode */
            barcode?: string | null;
            /** Color */
            color: string;
            /** Id */
            id: string;
            /** List Price */
            list_price: number;
            /** On Hand */
            on_hand: number;
            /**
             * Option Key
             * @default DEFAULT
             */
            option_key: string;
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
        /** Assignment */
        Assignment: {
            /** Reason */
            reason: string;
            /**
             * Staff Id
             * Format: uuid
             */
            staff_id: string;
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
        /** AttemptDTO */
        AttemptDTO: {
            /** Attempt No */
            attempt_no: number;
            /** Error Code */
            error_code: string | null;
            /** Finished At */
            finished_at: string | null;
            /** Provider Message Id */
            provider_message_id: string | null;
            /**
             * Started At
             * Format: date-time
             */
            started_at: string;
            /** Status */
            status: string;
        };
        /** AudienceCustomerDTO */
        AudienceCustomerDTO: {
            /** Completed Orders */
            completed_orders: number;
            /** Customer Code */
            customer_code: string;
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
        /** AuditLogDTO */
        AuditLogDTO: {
            /** Action */
            action: string;
            /** Actor Role */
            actor_role: string | null;
            /** Actor Type */
            actor_type: string;
            /** Changes */
            changes: {
                [key: string]: unknown;
            };
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Customer Id */
            customer_id: string | null;
            /** Entity Id */
            entity_id: string;
            /** Entity Type */
            entity_type: string;
            /** Id */
            id: number;
            /** Internal Account Id */
            internal_account_id: string | null;
            /** Reason */
            reason: string | null;
            /** Request Id */
            request_id: string;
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
        /** Body_upload_media_api_v1_media_post */
        Body_upload_media_api_v1_media_post: {
            /**
             * File
             * Format: binary
             */
            file: string;
            /**
             * Purpose
             * @default PRODUCT
             */
            purpose: string;
            /**
             * Target Id
             * @description ID đích catalog. Bỏ trống khi tải logo cho hãng mới.
             */
            target_id?: string | null;
        };
        /** Brand */
        Brand: {
            /** Brand Code */
            brand_code: string;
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
            /**
             * Logo Asset Id
             * Format: uuid
             */
            logo_asset_id: string;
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
            /**
             * Logo Asset Id
             * Format: uuid
             */
            logo_asset_id: string;
            /** Name */
            name: string;
            /** Slug */
            slug?: string | null;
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
        /** CODConfirmation */
        CODConfirmation: {
            /** Paid Amount */
            paid_amount: number;
            /** Paid At */
            paid_at?: string | null;
        };
        /** CartDTO */
        CartDTO: {
            /** Items */
            items: components["schemas"]["CartLine"][];
            /** Rejected */
            rejected?: components["schemas"]["RejectedItem"][];
            /** Subtotal */
            subtotal: number;
            /** Synced Variant Ids */
            synced_variant_ids?: string[];
            /** Total Quantity */
            total_quantity: number;
            /** Version */
            version: number;
        };
        /** CartLine */
        CartLine: {
            /** Color */
            color: string | null;
            /** Image */
            image: string | null;
            /** Line Total */
            line_total: number;
            /** Product Name */
            product_name: string | null;
            /** Product Slug */
            product_slug: string | null;
            /** Quantity */
            quantity: number;
            /** Selected */
            selected: boolean;
            /** Size */
            size: string | null;
            /** Sku */
            sku: string | null;
            /** Unavailable Reason */
            unavailable_reason: string | null;
            /** Unit Price */
            unit_price: number | null;
            /** Variant Id */
            variant_id: string;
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
            /** Product Code */
            product_code: string;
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
            /** Product Code */
            product_code: string;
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
            /** Category Code */
            category_code: string;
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
            slug?: string | null;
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
        /** ChangeItem */
        ChangeItem: {
            /** Quantity */
            quantity?: number | null;
            /** Selected */
            selected?: boolean | null;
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
        /** ChatHistoryMessage */
        ChatHistoryMessage: {
            /** Content */
            content: string;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Id */
            id: number;
            /** References */
            references?: {
                [key: string]: unknown;
            } | unknown[] | null;
            /** Role */
            role: string;
        };
        /** ChatProductCard */
        ChatProductCard: {
            /** Color */
            color?: string | null;
            /** Image */
            image: string | null;
            /** In Stock */
            in_stock: boolean | null;
            /** List Price */
            list_price: number;
            /** Name */
            name: string;
            /** Product Code */
            product_code: string;
            /** Release Id */
            release_id?: string | null;
            /** Size */
            size?: string | null;
            /** Slug */
            slug: string;
            /** Variant Id */
            variant_id?: string | null;
            /** Voucher Label */
            voucher_label?: string | null;
        };
        /** ChatRequest */
        ChatRequest: {
            /** Message */
            message: string;
            /** Request Id */
            request_id?: string | null;
            /** Session Id */
            session_id?: string | null;
        };
        /** ChatResponse */
        ChatResponse: {
            /** Destination */
            destination?: ("/account/orders" | "/account/vouchers" | "/promotions") | null;
            /** Products */
            products?: components["schemas"]["ChatProductCard"][];
            /**
             * Queried At
             * Format: date-time
             */
            queried_at: string;
            /** Reply */
            reply: string;
            /**
             * Session Id
             * Format: uuid
             */
            session_id: string;
            /** Sources */
            sources?: string[];
            /** Stats */
            stats?: {
                [key: string]: unknown;
            } | null;
        };
        /** CheckoutItemInput */
        CheckoutItemInput: {
            /** Expected Unit Price */
            expected_unit_price?: number | null;
            /** Quantity */
            quantity: number;
            /** Variant Id */
            variant_id: string;
        };
        /** CheckoutQuoteRequest */
        CheckoutQuoteRequest: {
            /** Address Id */
            address_id?: string | null;
            /** Cart Version */
            cart_version?: number | null;
            /** Items */
            items: components["schemas"]["CheckoutItemInput"][];
            shipping_address?: components["schemas"]["ShippingAddressInput"] | null;
            /** Voucher Id */
            voucher_id?: string | null;
        };
        /** CheckoutQuoteResponse */
        CheckoutQuoteResponse: {
            /**
             * Address Version
             * @description Phiên bản người nhận và nơi giao của address_id.
             */
            address_version?: string | null;
            /**
             * Currency
             * @default VND
             */
            currency: string;
            /** Discount Amount */
            discount_amount: number;
            /** Eligible Subtotal */
            eligible_subtotal: number;
            /** Lines */
            lines: components["schemas"]["QuoteLineDTO"][];
            /** Shipping Fee */
            shipping_fee: number;
            /** Subtotal */
            subtotal: number;
            /** Total */
            total: number;
            /**
             * Voucher Applied
             * @default false
             */
            voucher_applied: boolean;
            /** Voucher Reason */
            voucher_reason?: string | null;
            /** Voucher Reason Code */
            voucher_reason_code?: string | null;
        };
        /** CheckoutSessionResponse */
        CheckoutSessionResponse: {
            /** Checkout Url */
            checkout_url?: string | null;
            /** Expires At */
            expires_at?: string | null;
            /**
             * Payment Id
             * Format: uuid
             */
            payment_id: string;
            /** Session Id */
            session_id?: string | null;
            /**
             * Status
             * @enum {string}
             */
            status: "CREATING" | "PENDING" | "PROCESSING" | "SUCCEEDED" | "REFUNDED" | "FAILED" | "EXPIRED" | "CANCELLED" | "REVIEW_REQUIRED";
            /** Transaction Code */
            transaction_code: string;
        };
        /** Conversation */
        Conversation: {
            /** Conversation Code */
            conversation_code: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Staff Name */
            staff_name: string | null;
            /**
             * Status
             * @enum {string}
             */
            status: "WAITING" | "ACTIVE" | "CLOSED";
            /** Unread */
            unread: number;
            /** Version */
            version: number;
        };
        /** ConversationPage */
        ConversationPage: {
            /** Items */
            items: components["schemas"]["Conversation"][];
            /** Page */
            page: number;
            /** Page Size */
            page_size: number;
            /** Total */
            total: number;
            /** Unread Total */
            unread_total: number;
        };
        /** CreateOrderRequest */
        CreateOrderRequest: {
            /** Address Id */
            address_id?: string | null;
            /**
             * Address Version
             * @description Gửi nguyên phiên bản báo giá khi dùng address_id.
             */
            address_version?: string | null;
            /** Cart Version */
            cart_version?: number | null;
            /** Expected Discount Amount */
            expected_discount_amount?: number | null;
            /** Expected Total */
            expected_total?: number | null;
            /** Items */
            items: components["schemas"]["CheckoutItemInput"][];
            /**
             * Payment Method
             * @default STRIPE
             * @enum {string}
             */
            payment_method: "STRIPE" | "COD" | "stripe" | "cod";
            recipient?: components["schemas"]["RecipientInput"] | null;
            shipping_address?: components["schemas"]["ShippingAddressInput"] | null;
            /** Voucher Id */
            voucher_id?: string | null;
        };
        /** CreateStaffRequest */
        CreateStaffRequest: {
            /** Email */
            email: string;
            /** Full Name */
            full_name: string;
            /** Phone */
            phone?: string | null;
            /** Username */
            username: string;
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
            /** Recipient Name */
            recipient_name?: string | null;
            /** Recipient Phone */
            recipient_phone?: string | null;
            /** Ward Code */
            ward_code: string;
            /** Ward Name */
            ward_name: string;
        };
        /** DeliveryDTO */
        DeliveryDTO: {
            /** Accepted At */
            accepted_at: string | null;
            /** Attempt Count */
            attempt_count: number;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Event Type */
            event_type: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Last Error Code */
            last_error_code: string | null;
            /**
             * Next Attempt At
             * Format: date-time
             */
            next_attempt_at: string;
            /** Order Id */
            order_id: string | null;
            /** Provider Message Id */
            provider_message_id: string | null;
            /** Recipient */
            recipient: string;
            /**
             * Status
             * @enum {string}
             */
            status: "PENDING" | "SENDING" | "PROVIDER_ACCEPTED" | "FAILED_PERMANENT" | "OUTCOME_UNKNOWN" | "CANCELLED";
            /** Voucher Id */
            voucher_id: string | null;
        };
        /** DeliveryFailure */
        DeliveryFailure: {
            /**
             * Action
             * @enum {string}
             */
            action: "REDELIVER" | "RETURN";
            /** Internal Note */
            internal_note?: string | null;
            /** Reason */
            reason: string;
            /** Version */
            version: number;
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
            /** Sku */
            sku: string;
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
        /** ForgotPasswordResponse */
        ForgotPasswordResponse: {
            /** Message */
            message: string;
            /** Reset Token Preview */
            reset_token_preview?: string | null;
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
             * @description Nếu bỏ trống, dùng vị trí bắt đầu từ 0 hoặc số trống kế tiếp.
             */
            sort_order?: number;
            /** Variant Id */
            variant_id?: string | null;
        };
        /** InternalChangePasswordRequest */
        InternalChangePasswordRequest: {
            /** Confirm Password */
            confirm_password: string;
            /** Current Password */
            current_password: string;
            /** New Password */
            new_password: string;
        };
        /** InternalHistoryDTO */
        InternalHistoryDTO: {
            /** Actor Type */
            actor_type: string;
            /**
             * At
             * Format: date-time
             */
            at: string;
            /** Details */
            details: {
                [key: string]: unknown;
            } | null;
            /** Event Kind */
            event_kind?: string | null;
            /** From Status */
            from_status?: string | null;
            /** Internal Account Id */
            internal_account_id: string | null;
            /** Internal Note */
            internal_note: string | null;
            /** Reason */
            reason?: string | null;
            /**
             * Status
             * @enum {string}
             */
            status: "PENDING_PAYMENT" | "CONFIRMED" | "PREPARING" | "SHIPPING" | "COMPLETED" | "RETURNED" | "CANCELLED" | "EXPIRED";
        };
        /**
         * InternalMe
         * @description Internal Staff/Admin profile response (G02 · tai_khoan_noi_bo).
         */
        InternalMe: {
            /** Avatar Url */
            avatar_url: string | null;
            /** Email */
            email: string;
            /** Email Verified */
            email_verified: boolean;
            /** Employee Code */
            employee_code: string;
            /** Full Name */
            full_name: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Phone */
            phone: string;
            /**
             * Role
             * @enum {string}
             */
            role: "STAFF" | "ADMIN";
            /**
             * Status
             * @enum {string}
             */
            status: "INVITED" | "ACTIVE" | "SUSPENDED" | "REVOKED";
            /** Username */
            username: string;
            /** Version */
            version: number;
        };
        /** InternalReason */
        InternalReason: {
            /** Internal Note */
            internal_note?: string | null;
            /** Reason */
            reason: string;
        };
        /** InventoryAdjustmentDTO */
        InventoryAdjustmentDTO: {
            /** Available */
            available: number;
            /** Id */
            id: string;
            /** Movement Code */
            movement_code?: string | null;
            /** On Hand */
            on_hand: number;
            /** Reserved */
            reserved: number;
            /** Version */
            version: number;
        };
        /** InventoryIssueRequest */
        InventoryIssueRequest: {
            /** Reason */
            reason: string;
        };
        /** IssueDTO */
        IssueDTO: {
            /** Closed At */
            closed_at: string | null;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Handled By */
            handled_by: string | null;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Issue Code */
            issue_code: string;
            /** Order Id */
            order_id: string | null;
            /** Reason */
            reason: string;
            /**
             * Reported By
             * Format: uuid
             */
            reported_by: string;
            /** Resolution */
            resolution: string | null;
            /**
             * Status
             * @enum {string}
             */
            status: "OPEN" | "IN_REVIEW" | "RESOLVED" | "CLOSED";
            /** Variant Id */
            variant_id: string | null;
        };
        /** IssueUpdateRequest */
        IssueUpdateRequest: {
            /** Resolution */
            resolution: string;
            /**
             * Status
             * @enum {string}
             */
            status: "IN_REVIEW" | "RESOLVED" | "CLOSED";
        };
        JsonValue: unknown;
        /** LoginRequest */
        LoginRequest: {
            /** Password */
            password: string;
            /** Username */
            username: string;
        };
        /** MarkReadInput */
        MarkReadInput: {
            /**
             * Read
             * @default true
             * @constant
             */
            read: true;
        };
        /** MediaDTO */
        MediaDTO: {
            /** Content Type */
            content_type: string | null;
            /** Height */
            height: number | null;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Purpose */
            purpose: string;
            /** Size Bytes */
            size_bytes: number | null;
            /** Status */
            status: string;
            /** Target Id */
            target_id: string | null;
            /** Url */
            url: string;
            /** Width */
            width: number | null;
        };
        /** MediaUrlDTO */
        MediaUrlDTO: {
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
            /** Url */
            url: string;
        };
        /** MergeCart */
        MergeCart: {
            /** Items */
            items: components["schemas"]["MergeItem"][];
        };
        /** MergeItem */
        MergeItem: {
            /** Quantity */
            quantity: number;
            /**
             * Selected
             * @default true
             */
            selected: boolean;
            /** Variant Id */
            variant_id: string;
        };
        /** Message */
        Message: {
            /** Content */
            content: string;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Id */
            id: number;
            /** Read At */
            read_at: string | null;
            /**
             * Sender Type
             * @enum {string}
             */
            sender_type: "CUSTOMER" | "STAFF";
        };
        /** MovementDTO */
        MovementDTO: {
            /** Actor Name */
            actor_name: string | null;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Delta On Hand */
            delta_on_hand: number;
            /** Delta Reserved */
            delta_reserved: number;
            /** Employee Code */
            employee_code: string | null;
            /**
             * Kind
             * @enum {string}
             */
            kind: "IMPORT" | "ADJUST" | "RESERVE" | "RELEASE" | "CONSUME";
            /** Movement Code */
            movement_code: string;
            /** Order Code */
            order_code: string | null;
            /** Reason */
            reason: string;
            /** Sku */
            sku: string;
            /** Stocktake Code */
            stocktake_code: string | null;
            /** Variant Id */
            variant_id: string;
        };
        /** NotificationDTO */
        NotificationDTO: {
            /** Body */
            body: string;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Event Type */
            event_type: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Read At */
            read_at: string | null;
            /** Target Path */
            target_path: string;
            /** Title */
            title: string;
        };
        /** OrderAssignRequest */
        OrderAssignRequest: {
            /**
             * Reason
             * @default Phân công nhân viên xử lý đơn
             */
            reason: string;
            /** Staff Id */
            staff_id?: string | null;
            /** Version */
            version: number;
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
             */
            currency: string;
            /**
             * Discount Amount
             * @default 0
             */
            discount_amount: number;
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
            payment_status: "CREATING" | "PENDING" | "PROCESSING" | "SUCCEEDED" | "REFUNDED" | "FAILED" | "EXPIRED" | "CANCELLED" | "REVIEW_REQUIRED";
            recipient: components["schemas"]["app__modules__orders__schemas__RecipientDTO"];
            shipping_address: components["schemas"]["ShippingAddressDTO"];
            /** Shipping Fee */
            shipping_fee: number;
            /**
             * Status
             * @enum {string}
             */
            status: "PENDING_PAYMENT" | "CONFIRMED" | "PREPARING" | "SHIPPING" | "COMPLETED" | "RETURNED" | "CANCELLED" | "EXPIRED";
            /** Stripe Mode */
            stripe_mode: ("mock" | "test") | null;
            /** Subtotal */
            subtotal: number;
            /** Total */
            total: number;
            /**
             * Version
             * @default 1
             */
            version: number;
        };
        /** OrderHistoryDTO */
        OrderHistoryDTO: {
            /**
             * At
             * Format: date-time
             */
            at: string;
            /** Event Kind */
            event_kind?: string | null;
            /** From Status */
            from_status?: string | null;
            /** Reason */
            reason?: string | null;
            /**
             * Status
             * @enum {string}
             */
            status: "PENDING_PAYMENT" | "CONFIRMED" | "PREPARING" | "SHIPPING" | "COMPLETED" | "RETURNED" | "CANCELLED" | "EXPIRED";
        };
        /** OrderIssueRequest */
        OrderIssueRequest: {
            /** Reason */
            reason: string;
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
            /** Unit List Price */
            unit_list_price: number;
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
        /** OrderTransitionRequest */
        OrderTransitionRequest: {
            /** Internal Note */
            internal_note?: string | null;
            /**
             * Reason
             * @default Cập nhật tiến độ xử lý đơn
             */
            reason: string;
            /**
             * To Status
             * @enum {string}
             */
            to_status: "CONFIRMED" | "PREPARING" | "SHIPPING" | "COMPLETED";
            /** Version */
            version: number;
        };
        /** OtpRequest */
        OtpRequest: {
            /** Otp Code */
            otp_code: string;
        };
        /** PageResult */
        PageResult_MovementDTO_: {
            /** Items */
            items: components["schemas"]["MovementDTO"][];
            /** Page */
            page: number;
            /** Page Size */
            page_size: number;
            /** Total */
            total: number;
        };
        /** PageResult */
        PageResult_ReservationDTO_: {
            /** Items */
            items: components["schemas"]["ReservationDTO"][];
            /** Page */
            page: number;
            /** Page Size */
            page_size: number;
            /** Total */
            total: number;
        };
        /** PageResult */
        PageResult_StocktakeSummary_: {
            /** Items */
            items: components["schemas"]["StocktakeSummary"][];
            /** Page */
            page: number;
            /** Page Size */
            page_size: number;
            /** Total */
            total: number;
        };
        /** Page[AttemptDTO] */
        Page_AttemptDTO_: {
            /** Items */
            items: components["schemas"]["AttemptDTO"][];
            /** Page */
            page: number;
            /** Page Size */
            page_size: number;
            /** Total */
            total: number;
        };
        /** Page[DeliveryDTO] */
        Page_DeliveryDTO_: {
            /** Items */
            items: components["schemas"]["DeliveryDTO"][];
            /** Page */
            page: number;
            /** Page Size */
            page_size: number;
            /** Total */
            total: number;
        };
        /** Page[NotificationDTO] */
        Page_NotificationDTO_: {
            /** Items */
            items: components["schemas"]["NotificationDTO"][];
            /** Page */
            page: number;
            /** Page Size */
            page_size: number;
            /** Total */
            total: number;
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
        /** Page[RecipientDTO] */
        Page_RecipientDTO_: {
            /** Items */
            items: components["schemas"]["app__modules__vouchers__schemas__RecipientDTO"][];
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
        /** PaymentAttemptDTO */
        PaymentAttemptDTO: {
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Expected Amount */
            expected_amount: number;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Intent Id */
            intent_id: string | null;
            /** Last Error Code */
            last_error_code: string | null;
            /** Paid Amount */
            paid_amount: number | null;
            /** Paid At */
            paid_at: string | null;
            /** Payment Mode */
            payment_mode: string;
            /** Provider */
            provider: string;
            /** Review Reason */
            review_reason: string | null;
            /** Review Required */
            review_required: boolean;
            /** Session Id */
            session_id: string | null;
            /**
             * Status
             * @enum {string}
             */
            status: "CREATING" | "PENDING" | "PROCESSING" | "SUCCEEDED" | "REFUNDED" | "FAILED" | "EXPIRED" | "CANCELLED" | "REVIEW_REQUIRED";
            /** Transaction Code */
            transaction_code: string;
        };
        /** ProductCreate */
        ProductCreate: {
            /** Brand Id */
            brand_id?: string | null;
            /** Category Id */
            category_id?: string | null;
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
            slug?: string | null;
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
            /** Program Code */
            program_code: string;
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
            /** Code */
            code: string;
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
            /** Promo Code */
            promo_code?: string | null;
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
            /** Brand Code */
            brand_code: string;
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
            /** Category Code */
            category_code: string;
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
            /** Barcode */
            barcode?: string | null;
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
            /**
             * Option Key
             * @default DEFAULT
             */
            option_key: string;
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
        /** QuoteLineDTO */
        QuoteLineDTO: {
            /** Color */
            color: string | null;
            /** Image */
            image: string | null;
            /** In Stock */
            in_stock: boolean;
            /** Line Total */
            line_total: number;
            /** Product Id */
            product_id: string;
            /** Product Name */
            product_name: string;
            /** Product Slug */
            product_slug: string;
            /** Quantity */
            quantity: number;
            /** Size */
            size: string | null;
            /** Sku */
            sku: string;
            /** Unit List Price */
            unit_list_price: number;
            /** Variant Id */
            variant_id: string;
        };
        /** Read */
        Read: {
            /** Through */
            through: number;
        };
        /** ReasonInput */
        ReasonInput: {
            /** Reason */
            reason: string;
        };
        /** RecipientInput */
        RecipientInput: {
            /** Full Name */
            full_name: string;
            /** Phone */
            phone: string;
        };
        /** RefundDTO */
        RefundDTO: {
            /** Amount */
            amount: number;
            /** History */
            history: {
                [key: string]: unknown;
            }[];
            /**
             * Payment Id
             * Format: uuid
             */
            payment_id: string;
            /** Reason */
            reason: string;
            /** Refund Id */
            refund_id: string | null;
            /**
             * Requested By
             * Format: uuid
             */
            requested_by: string;
            /** Status */
            status: string;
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
        /** RejectedItem */
        RejectedItem: {
            /** Reason */
            reason: string;
            /** Variant Id */
            variant_id: string;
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
            /** Code */
            code: string;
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
            /** Promo Code */
            promo_code?: string | null;
            /** Quota */
            quota: number;
            /**
             * Recipient Total
             * @default 0
             */
            recipient_total: number;
            /** Recipients */
            recipients?: {
                [key: string]: unknown;
            }[];
            /** Release Code */
            release_code: string;
            /** Rule Snapshot */
            rule_snapshot: {
                [key: string]: unknown;
            };
            /** Scope Snapshot */
            scope_snapshot: {
                [key: string]: unknown;
            };
            /**
             * Selected Count
             * @default 0
             */
            selected_count: number;
            /**
             * Skipped Count
             * @default 0
             */
            skipped_count: number;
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
            /** Promo Code */
            promo_code?: string | null;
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
            /** Promo Code */
            promo_code?: string | null;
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
        /** ReportQuery */
        ReportQuery: {
            /**
             * From
             * @description Ngày đầu kỳ theo giờ Việt Nam.
             */
            from?: string | null;
            /**
             * Group By
             * @default month
             * @enum {string}
             */
            group_by: "day" | "month" | "year";
            /**
             * Payment Mode
             * @default TEST
             * @enum {string}
             */
            payment_mode: "TEST" | "LIVE";
            /**
             * Threshold
             * @default 3
             */
            threshold: number;
            /**
             * To
             * @description Ngày kết thúc, không tính ngày này.
             */
            to?: string | null;
            /**
             * Top N
             * @default 10
             */
            top_n: number;
        };
        /** ReservationDTO */
        ReservationDTO: {
            /**
             * Expires At
             * Format: date-time
             */
            expires_at: string;
            /** Order Code */
            order_code: string;
            /**
             * Order Id
             * Format: uuid
             */
            order_id: string;
            /** Quantity */
            quantity: number;
            /**
             * Reserved At
             * Format: date-time
             */
            reserved_at: string;
            /** Sku */
            sku: string;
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
        /** RetryInput */
        RetryInput: {
            /**
             * Reason
             * @default Gửi lại lần gửi đã xác nhận thất bại
             */
            reason: string;
        };
        /** ReturnInspection */
        ReturnInspection: {
            /** Internal Note */
            internal_note?: string | null;
            /** Reason */
            reason: string;
            /** Received */
            received: {
                [key: string]: number;
            };
            /** Sellable */
            sellable: {
                [key: string]: number;
            };
            /** Version */
            version: number;
        };
        /** RevenueBucketDTO */
        RevenueBucketDTO: {
            /** Discount Vnd */
            discount_vnd: number;
            /**
             * Method
             * @enum {string}
             */
            method: "STRIPE" | "COD";
            /** Paid Orders */
            paid_orders: number;
            /** Paid Revenue Vnd */
            paid_revenue_vnd: number;
            /**
             * Period Start
             * Format: date
             */
            period_start: string;
            /** Shipping Vnd */
            shipping_vnd: number;
            /** Subtotal Vnd */
            subtotal_vnd: number;
        };
        /** RevenueDTO */
        RevenueDTO: {
            /**
             * Method
             * @enum {string}
             */
            method: "STRIPE" | "COD";
            /** Paid Orders */
            paid_orders: number;
            /** Paid Revenue Vnd */
            paid_revenue_vnd: number;
        };
        /** ReviewStocktake */
        ReviewStocktake: {
            /**
             * Decision
             * @enum {string}
             */
            decision: "APPROVE" | "REJECT";
            /** Note */
            note?: string | null;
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
            items?: components["schemas"]["ScopeItem"][];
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
        /** SelectItems */
        SelectItems: {
            /** Selected */
            selected: boolean;
        };
        /** Send */
        Send: {
            /** Content */
            content: string;
            /**
             * Idempotency Key
             * Format: uuid
             */
            idempotency_key: string;
        };
        /** ShippingAddressDTO */
        ShippingAddressDTO: {
            /** Note */
            note?: string | null;
            /**
             * Province Name
             * @default
             */
            province_name: string;
            /** Street Address */
            street_address: string;
            /**
             * Ward Name
             * @default
             */
            ward_name: string;
        };
        /** ShippingAddressInput */
        ShippingAddressInput: {
            /**
             * Country
             * @default VN
             * @constant
             */
            country: "VN";
            /** Note */
            note?: string | null;
            /** Province Code */
            province_code: string;
            /**
             * Province Name
             * @default
             */
            province_name: string;
            /** Street Address */
            street_address: string;
            /** Ward Code */
            ward_code: string;
            /**
             * Ward Name
             * @default
             */
            ward_name: string;
        };
        /** StaffDTO */
        StaffDTO: {
            /** Activation Token Preview */
            activation_token_preview?: string | null;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Email */
            email: string;
            /** Employee Code */
            employee_code: string;
            /** Full Name */
            full_name: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Invitation Expires At */
            invitation_expires_at?: string | null;
            /** Invitation Status */
            invitation_status?: ("PENDING" | "EXPIRED" | "ACTIVATED" | "REVOKED") | null;
            /** Phone */
            phone: string | null;
            /**
             * Role
             * @enum {string}
             */
            role: "STAFF" | "ADMIN";
            /**
             * Status
             * @enum {string}
             */
            status: "INVITED" | "ACTIVE" | "SUSPENDED" | "REVOKED";
            /** User Code */
            user_code: string;
            /** Username */
            username: string;
            /** Version */
            version: number;
        };
        /** StaffInventoryDTO */
        StaffInventoryDTO: {
            /** Available */
            available: number;
            /** On Hand */
            on_hand: number;
            /** Product Code */
            product_code: string;
            /** Product Id */
            product_id: string;
            /** Product Name */
            product_name: string;
            /** Reserved */
            reserved: number;
            /** Sku */
            sku: string;
            /** Variant Id */
            variant_id: string;
            /** Version */
            version: number;
        };
        /** StaffOrderDTO */
        StaffOrderDTO: {
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /**
             * Currency
             * @default VND
             */
            currency: string;
            /**
             * Discount Amount
             * @default 0
             */
            discount_amount: number;
            /** History */
            history: components["schemas"]["InternalHistoryDTO"][];
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Items */
            items: components["schemas"]["OrderLineDTO"][];
            /** Number */
            number: string;
            /**
             * Payment Method
             * @enum {string}
             */
            payment_method: "stripe" | "cod";
            /**
             * Payment Status
             * @enum {string}
             */
            payment_status: "CREATING" | "PENDING" | "PROCESSING" | "SUCCEEDED" | "REFUNDED" | "FAILED" | "EXPIRED" | "CANCELLED" | "REVIEW_REQUIRED";
            recipient: components["schemas"]["app__modules__orders__schemas__RecipientDTO"];
            shipping_address: components["schemas"]["ShippingAddressDTO"];
            /** Shipping Fee */
            shipping_fee: number;
            /**
             * Status
             * @enum {string}
             */
            status: "PENDING_PAYMENT" | "CONFIRMED" | "PREPARING" | "SHIPPING" | "COMPLETED" | "RETURNED" | "CANCELLED" | "EXPIRED";
            /** Subtotal */
            subtotal: number;
            /** Total */
            total: number;
            /**
             * Version
             * @default 1
             */
            version: number;
        };
        /** StaffOrderPageDTO */
        StaffOrderPageDTO: {
            /** Items */
            items: components["schemas"]["StaffOrderDTO"][];
            /** Page */
            page: number;
            /** Page Size */
            page_size: number;
            /** Total */
            total: number;
        };
        /** StaffPageDTO */
        StaffPageDTO: {
            /** Items */
            items: components["schemas"]["StaffDTO"][];
            /** Page */
            page: number;
            /** Page Size */
            page_size: number;
            /** Total */
            total: number;
        };
        /** StaffPerformanceDTO */
        StaffPerformanceDTO: {
            /** Cancelled */
            cancelled: number;
            /** Completed */
            completed: number;
            /** Employee Code */
            employee_code: string;
        };
        /** Start */
        Start: {
            /** Chat Session Id */
            chat_session_id?: string | null;
        };
        /** StockAdjustmentRequest */
        StockAdjustmentRequest: {
            /** Counted On Hand */
            counted_on_hand?: number | null;
            /** Delta On Hand */
            delta_on_hand: number;
            /** Expected Version */
            expected_version?: number | null;
            /** Idempotency Key */
            idempotency_key: string;
            /** Reason */
            reason: string;
        };
        /** StockAvailabilityDTO */
        StockAvailabilityDTO: {
            /** Available */
            available: number;
            /** Product Code */
            product_code: string;
            /** Product Name */
            product_name: string;
            /** Sku */
            sku: string;
        };
        /** StockCountPreviewDTO */
        StockCountPreviewDTO: {
            /** Can Adjust */
            can_adjust: boolean;
            /** Counted On Hand */
            counted_on_hand: number;
            /** Delta On Hand */
            delta_on_hand: number;
            /** Expected Version */
            expected_version: number;
            /** On Hand */
            on_hand: number;
            /** Reserved */
            reserved: number;
            /** Variant Id */
            variant_id: string;
        };
        /** StocktakeCount */
        StocktakeCount: {
            /** Counted On Hand */
            counted_on_hand: number;
            /** Expected Version */
            expected_version: number;
            /** Variant Id */
            variant_id: string;
        };
        /** StocktakeDetail */
        StocktakeDetail: {
            /** Changed Count */
            changed_count: number;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Item Count */
            item_count: number;
            /** Items */
            items: components["schemas"]["StocktakeLine"][];
            /** Reason */
            reason: string;
            /** Review Note */
            review_note: string | null;
            /** Reviewed At */
            reviewed_at: string | null;
            /** Reviewer Code */
            reviewer_code: string | null;
            /** Reviewer Name */
            reviewer_name: string | null;
            /**
             * Status
             * @enum {string}
             */
            status: "PENDING" | "APPROVED" | "REJECTED";
            /** Stocktake Code */
            stocktake_code: string;
            /**
             * Submitted At
             * Format: date-time
             */
            submitted_at: string;
            /** Submitter Code */
            submitter_code: string;
            /** Submitter Name */
            submitter_name: string;
        };
        /** StocktakeLine */
        StocktakeLine: {
            /** Counted On Hand */
            counted_on_hand: number;
            /** Delta On Hand */
            delta_on_hand: number;
            /** Expected Version */
            expected_version: number;
            /** Movement Code */
            movement_code: string | null;
            /** On Hand */
            on_hand: number;
            /** Product Name */
            product_name: string;
            /** Reserved */
            reserved: number;
            /** Sku */
            sku: string;
            /** Stale */
            stale: boolean;
            /** Variant Id */
            variant_id: string;
        };
        /** StocktakeSummary */
        StocktakeSummary: {
            /** Changed Count */
            changed_count: number;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Item Count */
            item_count: number;
            /** Reason */
            reason: string;
            /** Review Note */
            review_note: string | null;
            /** Reviewed At */
            reviewed_at: string | null;
            /** Reviewer Code */
            reviewer_code: string | null;
            /** Reviewer Name */
            reviewer_name: string | null;
            /**
             * Status
             * @enum {string}
             */
            status: "PENDING" | "APPROVED" | "REJECTED";
            /** Stocktake Code */
            stocktake_code: string;
            /**
             * Submitted At
             * Format: date-time
             */
            submitted_at: string;
            /** Submitter Code */
            submitter_code: string;
            /** Submitter Name */
            submitter_name: string;
        };
        /** SubmitStocktake */
        SubmitStocktake: {
            /** Idempotency Key */
            idempotency_key: string;
            /** Items */
            items: components["schemas"]["StocktakeCount"][];
            /** Reason */
            reason: string;
        };
        /** TopProductDTO */
        TopProductDTO: {
            /** Paid Orders */
            paid_orders: number;
            /** Product Code */
            product_code: string;
            /** Product Name */
            product_name: string;
            /** Subtotal Vnd */
            subtotal_vnd: number;
            /** Units Sold */
            units_sold: number;
        };
        /** TransitionInput */
        TransitionInput: {
            /** Reason */
            reason: string;
            /** Version */
            version: number;
        };
        /** UpdateAvatarRequest */
        UpdateAvatarRequest: {
            /** Asset Id */
            asset_id: string | null;
        };
        /** UpdateCustomerStatusRequest */
        UpdateCustomerStatusRequest: {
            /** Reason */
            reason: string;
            /**
             * Status
             * @enum {string}
             */
            status: "ACTIVE" | "SUSPENDED";
            /** Version */
            version: number;
        };
        /** UpdateMeRequest */
        UpdateMeRequest: {
            /**
             * Email
             * @description Chỉ bổ sung lần đầu. Không thể đổi hoặc xóa email đã lưu.
             */
            email?: string | null;
            /** Full Name */
            full_name?: string | null;
            /** Phone */
            phone?: string | null;
        };
        /** UpdateStaffStatusRequest */
        UpdateStaffStatusRequest: {
            /** Reason */
            reason: string;
            /**
             * Status
             * @enum {string}
             */
            status: "ACTIVE" | "SUSPENDED" | "REVOKED";
            /** Version */
            version: number;
        };
        /**
         * UserMe
         * @description Customer profile response (A01 · khach_hang).
         */
        UserMe: {
            /** Avatar Url */
            avatar_url: string | null;
            /** Customer Code */
            customer_code: string;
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
             * @default CUSTOMER
             * @constant
             */
            role: "CUSTOMER";
            /**
             * Status
             * @enum {string}
             */
            status: "ACTIVE" | "SUSPENDED" | "REVOKED";
            /** User Code */
            user_code: string;
            /** Username */
            username: string;
            /** Version */
            version: number;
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
            /** Barcode */
            barcode?: string | null;
            /** Color */
            color?: string | null;
            /**
             * Initial Stock
             * @default 0
             */
            initial_stock: number;
            /** List Price */
            list_price: number;
            /** Option Values */
            option_values?: {
                [key: string]: components["schemas"]["JsonValue"];
            };
            /** Size */
            size?: string | null;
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
            /** Barcode */
            barcode?: string | null;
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
        /** Version */
        Version: {
            /** Version */
            version: number;
        };
        /** VoucherReportDTO */
        VoucherReportDTO: {
            /** Issued */
            issued: number;
            /** Paid Discount Vnd */
            paid_discount_vnd: number;
            /** Release Code */
            release_code: string;
            /** Used */
            used: number;
        };
        /** WalletPage */
        WalletPage: {
            /** Counts */
            counts: {
                [key: string]: number;
            };
            /** Items */
            items: components["schemas"]["WalletVoucherDTO"][];
            /** Page */
            page: number;
            /** Page Size */
            page_size: number;
            /** Total */
            total: number;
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
            /** Voucher Code */
            voucher_code: string;
        };
        /** Ward */
        Ward: {
            /** Code */
            code: string;
            /** Name */
            name: string;
        };
        /** RecipientDTO */
        app__modules__orders__schemas__RecipientDTO: {
            /** Full Name */
            full_name: string;
            /** Phone */
            phone: string;
        };
        /** RecipientDTO */
        app__modules__vouchers__schemas__RecipientDTO: {
            /** Attempts */
            attempts: number | null;
            /**
             * Customer Id
             * Format: uuid
             */
            customer_id: string;
            /** Delivery Id */
            delivery_id: string | null;
            /** Email */
            email: string | null;
            /** Last Error Code */
            last_error_code: string | null;
            /** Mail Status */
            mail_status: string | null;
            /** Reason */
            reason: string | null;
            /** Status */
            status: string;
            /** Voucher Code */
            voucher_code: string | null;
            /** Voucher Id */
            voucher_id: string | null;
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
    admin_audit_logs_api_v1_admin_audit_logs_get: {
        parameters: {
            query?: {
                limit?: number;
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
                    "application/json": components["schemas"]["AuditLogDTO"][];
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
    admin_chat_api_v1_admin_chat_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AdminChatRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChatResponse"];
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
    admin_history_api_v1_admin_chat_sessions__session_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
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
                    "application/json": components["schemas"]["ChatHistoryMessage"][];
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
    archive_admin_api_v1_admin_chat_sessions__session_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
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
    list_customers_api_v1_admin_customers_get: {
        parameters: {
            query?: {
                q?: string;
                status?: ("ACTIVE" | "SUSPENDED" | "REVOKED") | null;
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
                    "application/json": components["schemas"]["AdminCustomerPageDTO"];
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
    get_customer_api_v1_admin_customers__customer_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                customer_id: string;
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
                    "application/json": components["schemas"]["AdminCustomerDTO"];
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
    update_customer_status_api_v1_admin_customers__customer_id__patch: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                customer_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateCustomerStatusRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminCustomerDTO"];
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
    customer_orders_api_v1_admin_customers__customer_id__orders_get: {
        parameters: {
            query?: {
                page?: number;
                page_size?: number;
            };
            header?: never;
            path: {
                customer_id: string;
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
                    "application/json": components["schemas"]["AdminOrderPageDTO"];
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
    deliveries_api_v1_admin_email_outbox_get: {
        parameters: {
            query?: {
                event_type?: string | null;
                related_code?: string | null;
                source_id?: string | null;
                status?: ("PENDING" | "SENDING" | "PROVIDER_ACCEPTED" | "FAILED_PERMANENT" | "OUTCOME_UNKNOWN" | "CANCELLED") | null;
                since?: string | null;
                until?: string | null;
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
                    "application/json": components["schemas"]["Page_DeliveryDTO_"];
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
    delivery_api_v1_admin_email_outbox__delivery_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                delivery_id: string;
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
                    "application/json": components["schemas"]["DeliveryDTO"];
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
    attempts_api_v1_admin_email_outbox__delivery_id__attempts_get: {
        parameters: {
            query?: {
                page?: number;
                page_size?: number;
            };
            header?: never;
            path: {
                delivery_id: string;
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
                    "application/json": components["schemas"]["Page_AttemptDTO_"];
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
    retry_api_v1_admin_email_outbox__delivery_id__retry_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                delivery_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RetryInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryDTO"];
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
    admin_list_movements_api_v1_admin_inventory_movements_get: {
        parameters: {
            query?: {
                page?: number;
                page_size?: number;
                movement_code?: string | null;
                stocktake_code?: string | null;
                sku?: string | null;
                order_code?: string | null;
                kind?: ("IMPORT" | "ADJUST" | "RESERVE" | "RELEASE" | "CONSUME") | null;
                from?: string | null;
                to?: string | null;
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
                    "application/json": components["schemas"]["PageResult_MovementDTO_"];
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
    review_stocktake_api_v1_admin_inventory_stocktakes__stocktake_id__review_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                stocktake_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReviewStocktake"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StocktakeDetail"];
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
    admin_list_issues_api_v1_admin_issues_get: {
        parameters: {
            query?: {
                status?: string | null;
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
                    "application/json": components["schemas"]["IssueDTO"][];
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
    admin_update_issue_api_v1_admin_issues__issue_id__patch: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                issue_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["IssueUpdateRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IssueDTO"];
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
    admin_list_orders_api_v1_admin_orders_get: {
        parameters: {
            query?: {
                status?: ("PENDING_PAYMENT" | "CONFIRMED" | "PREPARING" | "SHIPPING" | "COMPLETED" | "RETURNED" | "CANCELLED" | "EXPIRED") | null;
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
                    "application/json": components["schemas"]["AdminOrderPageDTO"];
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
    admin_get_order_api_v1_admin_orders__order_id__get: {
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
                    "application/json": components["schemas"]["AdminOrderDTO"];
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
    admin_assign_order_api_v1_admin_orders__order_id__assignment_patch: {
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
        requestBody: {
            content: {
                "application/json": components["schemas"]["OrderAssignRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminOrderDTO"];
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
    admin_cancel_order_api_v1_admin_orders__order_id__cancel_post: {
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
        requestBody: {
            content: {
                "application/json": components["schemas"]["InternalReason"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminOrderDTO"];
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
    confirm_cod_api_v1_admin_orders__order_id__cod_confirmation_post: {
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
        requestBody: {
            content: {
                "application/json": components["schemas"]["CODConfirmation"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminOrderDTO"];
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
    delivery_failure_api_v1_admin_orders__order_id__delivery_failures_post: {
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
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeliveryFailure"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminOrderDTO"];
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
    inspect_return_api_v1_admin_orders__order_id__return_inspection_post: {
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
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReturnInspection"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminOrderDTO"];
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
    admin_transition_order_api_v1_admin_orders__order_id__transitions_post: {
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
        requestBody: {
            content: {
                "application/json": components["schemas"]["OrderTransitionRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminOrderDTO"];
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
    admin_reconcile_payment_api_v1_admin_payments__payment_id__reconcile_post: {
        parameters: {
            query?: {
                session_id?: string | null;
                intent_id?: string | null;
            };
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                payment_id: string;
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
                    "application/json": {
                        [key: string]: unknown;
                    };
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
    refund_payment_api_v1_admin_payments__payment_id__refund_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                payment_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReasonInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RefundDTO"];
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
    export_admin_report_api_v1_admin_reports_export_get: {
        parameters: {
            query?: {
                /** @description Ngày đầu kỳ theo giờ Việt Nam. */
                from?: string | null;
                /** @description Ngày kết thúc, không tính ngày này. */
                to?: string | null;
                group_by?: "day" | "month" | "year";
                payment_mode?: "TEST" | "LIVE";
                threshold?: number;
                top_n?: number;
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
                    "text/csv": string;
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
    admin_report_summary_api_v1_admin_reports_summary_get: {
        parameters: {
            query?: {
                /** @description Ngày đầu kỳ theo giờ Việt Nam. */
                from?: string | null;
                /** @description Ngày kết thúc, không tính ngày này. */
                to?: string | null;
                group_by?: "day" | "month" | "year";
                payment_mode?: "TEST" | "LIVE";
                threshold?: number;
                top_n?: number;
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
                    "application/json": components["schemas"]["AdminSummaryDTO"];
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
    list_staff_api_v1_admin_staff_get: {
        parameters: {
            query?: {
                q?: string;
                status?: string | null;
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
                    "application/json": components["schemas"]["StaffPageDTO"];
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
    create_staff_api_v1_admin_staff_post: {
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
                "application/json": components["schemas"]["CreateStaffRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffDTO"];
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
    get_staff_api_v1_admin_staff__staff_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                staff_id: string;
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
                    "application/json": components["schemas"]["StaffDTO"];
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
    update_staff_status_api_v1_admin_staff__staff_id__patch: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                staff_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateStaffStatusRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffDTO"];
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
    resend_staff_invitation_api_v1_admin_staff__staff_id__invitations_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                staff_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffDTO"];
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
    listing_api_v1_admin_support_conversations_get: {
        parameters: {
            query?: {
                status?: ("WAITING" | "ACTIVE" | "CLOSED") | null;
                page?: number | null;
                page_size?: number | null;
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
                    "application/json": components["schemas"]["ConversationPage"] | components["schemas"]["Conversation"][];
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
    detail_api_v1_admin_support_conversations__key__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                key: string;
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
                    "application/json": components["schemas"]["Conversation"];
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
    assign_api_v1_admin_support_conversations__key__assignment_patch: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                key: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Assignment"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Conversation"];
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
    messages_api_v1_admin_support_conversations__key__messages_get: {
        parameters: {
            query?: {
                after?: number;
            };
            header?: never;
            path: {
                key: string;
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
                    "application/json": components["schemas"]["Message"][];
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
                "application/json": components["schemas"]["StockAdjustmentRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InventoryAdjustmentDTO"];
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
    admin_recipients_api_v1_admin_voucher_releases__release_id__recipients_get: {
        parameters: {
            query?: {
                page?: number;
                page_size?: number;
            };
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
                    "application/json": components["schemas"]["Page_RecipientDTO_"];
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
                    "application/json": components["schemas"]["ForgotPasswordResponse"];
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
    user_chat_api_v1_chat_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ChatRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChatResponse"];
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
    prepare_guest_api_v1_chat_guest_post: {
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
    user_history_api_v1_chat_sessions__session_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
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
                    "application/json": components["schemas"]["ChatHistoryMessage"][];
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
    archive_user_api_v1_chat_sessions__session_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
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
    checkout_quote_api_v1_checkout_quote_post: {
        parameters: {
            query?: never;
            header: {
                "x-requested-with"?: string | null;
                "X-Expected-Customer-Id": string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CheckoutQuoteRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CheckoutQuoteResponse"];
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
    internalLogin: {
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
                    "application/json": components["schemas"]["InternalMe"];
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
    internalLogout: {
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
    internalForgotPassword: {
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
                    "application/json": components["schemas"]["ForgotPasswordResponse"];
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
    internalResetPassword: {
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
    activate_staff_internal_api_v1_internal_auth_staff_activate_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ActivateStaffRequest"];
            };
        };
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
    getInternalMe: {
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
                    "application/json": components["schemas"]["InternalMe"];
                };
            };
        };
    };
    changeInternalPassword: {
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
                "application/json": components["schemas"]["InternalChangePasswordRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InternalMe"];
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
    updateMyAvatar: {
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
                "application/json": components["schemas"]["UpdateAvatarRequest"];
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
    get_cart_api_v1_me_cart_get: {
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
                    "application/json": components["schemas"]["CartDTO"];
                };
            };
        };
    };
    clear_cart_api_v1_me_cart_delete: {
        parameters: {
            query?: never;
            header: {
                "X-Cart-Version": number;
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
                    "application/json": components["schemas"]["CartDTO"];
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
    add_item_api_v1_me_cart_items_post: {
        parameters: {
            query?: never;
            header: {
                "X-Cart-Version": number;
                "x-requested-with"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddItem"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CartDTO"];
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
    delete_item_api_v1_me_cart_items__variant_id__delete: {
        parameters: {
            query?: never;
            header: {
                "X-Cart-Version": number;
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
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CartDTO"];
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
    change_item_api_v1_me_cart_items__variant_id__patch: {
        parameters: {
            query?: never;
            header: {
                "X-Cart-Version": number;
                "x-requested-with"?: string | null;
            };
            path: {
                variant_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ChangeItem"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CartDTO"];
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
    merge_cart_api_v1_me_cart_merge_post: {
        parameters: {
            query?: never;
            header: {
                "X-Cart-Version": number;
                "x-requested-with"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MergeCart"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CartDTO"];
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
    select_items_api_v1_me_cart_selection_patch: {
        parameters: {
            query?: never;
            header: {
                "X-Cart-Version": number;
                "x-requested-with"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SelectItems"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CartDTO"];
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
    inbox_api_v1_me_notifications_get: {
        parameters: {
            query?: {
                unread?: boolean | null;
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
                    "application/json": components["schemas"]["Page_NotificationDTO_"];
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
    mark_read_api_v1_me_notifications__notification_id__patch: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                notification_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MarkReadInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NotificationDTO"];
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
                    "application/json": components["schemas"]["WalletPage"];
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
    upload_media_api_v1_media_post: {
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
                "multipart/form-data": components["schemas"]["Body_upload_media_api_v1_media_post"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MediaDTO"];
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
            /** @description Không lưu được ảnh */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    get_media_raw_api_v1_media__asset_id__raw_get: {
        parameters: {
            query?: never;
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
                    "application/json": unknown;
                };
            };
            /** @description Chuyển hướng tới URL GCS đã ký */
            307: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Không tìm thấy ảnh có thể truy cập */
            404: {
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
            /** @description Không cấp được URL ký */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    get_media_url_api_v1_media__asset_id__url_get: {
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
                    "application/json": components["schemas"]["MediaUrlDTO"];
                };
            };
            /** @description Chuyển hướng khi redirect=true */
            307: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Không tìm thấy ảnh có thể truy cập */
            404: {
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
            /** @description Không cấp được URL ký */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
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
    retry_voucher_delivery_api_v1_operations_voucher_releases__release_id__deliveries__delivery_id__retry_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                release_id: string;
                delivery_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RetryInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryDTO"];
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
    operation_recipients_api_v1_operations_voucher_releases__release_id__recipients_get: {
        parameters: {
            query?: {
                page?: number;
                page_size?: number;
            };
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
                    "application/json": components["schemas"]["Page_RecipientDTO_"];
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
    list_my_orders_api_v1_orders_get: {
        parameters: {
            query?: {
                status?: ("PENDING_PAYMENT" | "CONFIRMED" | "PREPARING" | "SHIPPING" | "COMPLETED" | "RETURNED" | "CANCELLED" | "EXPIRED") | null;
                /** @description history gồm CANCELLED, EXPIRED, RETURNED. Dùng riêng với status. */
                status_group?: "history" | null;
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
    create_order_api_v1_orders_post: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": string;
                "x-requested-with"?: string | null;
                "X-Expected-Customer-Id": string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateOrderRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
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
    get_my_order_api_v1_orders__order_id__get: {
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
    cancel_my_order_api_v1_orders__order_id__cancel_post: {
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
        requestBody?: {
            content: {
                "application/json": components["schemas"]["ReasonInput"] | null;
            };
        };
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
    start_order_checkout_api_v1_orders__order_id__checkout_post: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string | null;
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
                    "application/json": components["schemas"]["CheckoutSessionResponse"];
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
    staff_list_inventory_api_v1_staff_inventory_get: {
        parameters: {
            query?: {
                page?: number;
                page_size?: number;
                q?: string;
                stock_status?: ("OUT_OF_STOCK" | "LOW_STOCK" | "IN_STOCK") | null;
                threshold?: number;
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
                    /** @description Số SKU khớp bộ lọc */
                    "X-Total-Count"?: number;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffInventoryDTO"][];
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
    list_stocktakes_api_v1_staff_inventory_stocktakes_get: {
        parameters: {
            query?: {
                page?: number;
                page_size?: number;
                status?: ("PENDING" | "APPROVED" | "REJECTED") | null;
                stocktake_code?: string | null;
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
                    "application/json": components["schemas"]["PageResult_StocktakeSummary_"];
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
    submit_stocktake_api_v1_staff_inventory_stocktakes_post: {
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
                "application/json": components["schemas"]["SubmitStocktake"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StocktakeDetail"];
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
    get_stocktake_api_v1_staff_inventory_stocktakes__stocktake_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                stocktake_id: string;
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
                    "application/json": components["schemas"]["StocktakeDetail"];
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
    preview_stock_count_api_v1_staff_inventory__variant_id__count_preview_get: {
        parameters: {
            query: {
                counted_on_hand: number;
            };
            header?: never;
            path: {
                variant_id: string;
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
                    "application/json": components["schemas"]["StockCountPreviewDTO"];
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
    staff_report_inventory_issue_api_v1_staff_inventory__variant_id__issues_post: {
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
        requestBody: {
            content: {
                "application/json": components["schemas"]["InventoryIssueRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IssueDTO"];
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
    staff_list_reservations_api_v1_staff_inventory__variant_id__reservations_get: {
        parameters: {
            query?: {
                page?: number;
                page_size?: number;
            };
            header?: never;
            path: {
                variant_id: string;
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
                    "application/json": components["schemas"]["PageResult_ReservationDTO_"];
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
    staff_list_orders_api_v1_staff_orders_get: {
        parameters: {
            query?: {
                status?: ("PENDING_PAYMENT" | "CONFIRMED" | "PREPARING" | "SHIPPING" | "COMPLETED" | "RETURNED" | "CANCELLED" | "EXPIRED") | null;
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
                    "application/json": components["schemas"]["StaffOrderPageDTO"];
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
    staff_get_order_api_v1_staff_orders__order_id__get: {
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
                    "application/json": components["schemas"]["StaffOrderDTO"];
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
    staff_report_order_issue_api_v1_staff_orders__order_id__issues_post: {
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
        requestBody: {
            content: {
                "application/json": components["schemas"]["OrderIssueRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IssueDTO"];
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
    staff_transition_order_api_v1_staff_orders__order_id__transitions_post: {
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
        requestBody: {
            content: {
                "application/json": components["schemas"]["OrderTransitionRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffOrderDTO"];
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
    listing_api_v1_staff_support_conversations_get: {
        parameters: {
            query?: {
                status?: ("WAITING" | "ACTIVE" | "CLOSED") | null;
                page?: number | null;
                page_size?: number | null;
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
                    "application/json": components["schemas"]["ConversationPage"] | components["schemas"]["Conversation"][];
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
    detail_api_v1_staff_support_conversations__key__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                key: string;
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
                    "application/json": components["schemas"]["Conversation"];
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
    accept_api_v1_staff_support_conversations__key__accept_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                key: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Version"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Conversation"];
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
    close_api_v1_staff_support_conversations__key__close_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                key: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Version"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Conversation"];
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
    messages_api_v1_staff_support_conversations__key__messages_get: {
        parameters: {
            query?: {
                after?: number;
            };
            header?: never;
            path: {
                key: string;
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
                    "application/json": components["schemas"]["Message"][];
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
    send_api_v1_staff_support_conversations__key__messages_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                key: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Send"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Message"];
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
    read_api_v1_staff_support_conversations__key__read_patch: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                key: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Read"];
            };
        };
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
    listing_api_v1_support_conversations_get: {
        parameters: {
            query?: {
                status?: ("WAITING" | "ACTIVE" | "CLOSED") | null;
                page?: number | null;
                page_size?: number | null;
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
                    "application/json": components["schemas"]["ConversationPage"] | components["schemas"]["Conversation"][];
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
    start_api_v1_support_conversations_post: {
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
                "application/json": components["schemas"]["Start"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Conversation"];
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
    detail_api_v1_support_conversations__key__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                key: string;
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
                    "application/json": components["schemas"]["Conversation"];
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
    close_api_v1_support_conversations__key__close_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                key: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Version"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Conversation"];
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
    messages_api_v1_support_conversations__key__messages_get: {
        parameters: {
            query?: {
                after?: number;
            };
            header?: never;
            path: {
                key: string;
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
                    "application/json": components["schemas"]["Message"][];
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
    send_api_v1_support_conversations__key__messages_post: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                key: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Send"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Message"];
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
    read_api_v1_support_conversations__key__read_patch: {
        parameters: {
            query?: never;
            header?: {
                "x-requested-with"?: string | null;
            };
            path: {
                key: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Read"];
            };
        };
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

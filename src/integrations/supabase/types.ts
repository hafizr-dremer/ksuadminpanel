export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      active_visitors: {
        Row: {
          created_at: string
          id: string
          last_active_at: string
          page_url: string | null
          product_id: string | null
          session_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          last_active_at?: string
          page_url?: string | null
          product_id?: string | null
          session_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          last_active_at?: string
          page_url?: string | null
          product_id?: string | null
          session_id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          description: string | null
          display_order: number | null
          id: string
          image_url: string | null
          is_active: boolean | null
          name: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      category_images: {
        Row: {
          category_id: string
          created_at: string
          id: string
          image_type: string
          image_url: string
        }
        Insert: {
          category_id: string
          created_at?: string
          id?: string
          image_type?: string
          image_url: string
        }
        Update: {
          category_id?: string
          created_at?: string
          id?: string
          image_type?: string
          image_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "category_images_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_actions: {
        Row: {
          action_type: string
          created_at: string
          id: string
          metadata: Json | null
          page_url: string | null
          product_id: string | null
          session_id: string
          user_id: string | null
        }
        Insert: {
          action_type: string
          created_at?: string
          id?: string
          metadata?: Json | null
          page_url?: string | null
          product_id?: string | null
          session_id: string
          user_id?: string | null
        }
        Update: {
          action_type?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          page_url?: string | null
          product_id?: string | null
          session_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_actions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_offer_products: {
        Row: {
          created_at: string | null
          id: string
          offer_id: string
          product_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          offer_id: string
          product_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          offer_id?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_offer_products_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "delivery_offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_offer_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_offers: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          min_subtotal: number | null
          offer_type: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          min_subtotal?: number | null
          offer_type: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          min_subtotal?: number | null
          offer_type?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      floating_bar: {
        Row: {
          background_color: string | null
          created_at: string
          display_order: number | null
          id: string
          is_active: boolean | null
          link_text: string | null
          link_url: string | null
          message: string
          text_color: string | null
          updated_at: string
        }
        Insert: {
          background_color?: string | null
          created_at?: string
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          link_text?: string | null
          link_url?: string | null
          message: string
          text_color?: string | null
          updated_at?: string
        }
        Update: {
          background_color?: string | null
          created_at?: string
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          link_text?: string | null
          link_url?: string | null
          message?: string
          text_color?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      hero_banners: {
        Row: {
          badge_text: string | null
          button_link: string | null
          button_text: string | null
          created_at: string
          description: string | null
          display_order: number | null
          id: string
          image_url: string | null
          is_active: boolean | null
          secondary_button_link: string | null
          secondary_button_text: string | null
          subtitle: string | null
          title: string
          updated_at: string
        }
        Insert: {
          badge_text?: string | null
          button_link?: string | null
          button_text?: string | null
          created_at?: string
          description?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          secondary_button_link?: string | null
          secondary_button_text?: string | null
          subtitle?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          badge_text?: string | null
          button_link?: string | null
          button_text?: string | null
          created_at?: string
          description?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          secondary_button_link?: string | null
          secondary_button_text?: string | null
          subtitle?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      inbox_conversations: {
        Row: {
          category: string
          created_at: string
          id: string
          last_message: string | null
          last_message_at: string | null
          last_message_type: string
          status: string
          unread_count: number
          user_email: string | null
          user_id: string
          user_name: string | null
        }
        Insert: {
          category?: string
          created_at?: string
          id?: string
          last_message?: string | null
          last_message_at?: string | null
          last_message_type?: string
          status?: string
          unread_count?: number
          user_email?: string | null
          user_id: string
          user_name?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          last_message?: string | null
          last_message_at?: string | null
          last_message_type?: string
          status?: string
          unread_count?: number
          user_email?: string | null
          user_id?: string
          user_name?: string | null
        }
        Relationships: []
      }
      inbox_messages: {
        Row: {
          conversation_id: string
          created_at: string
          id: string
          image_url: string | null
          is_delivered: boolean
          is_read: boolean
          message: string | null
          message_type: string
          sender_type: string
          voice_url: string | null
        }
        Insert: {
          conversation_id: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_delivered?: boolean
          is_read?: boolean
          message?: string | null
          message_type?: string
          sender_type: string
          voice_url?: string | null
        }
        Update: {
          conversation_id?: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_delivered?: boolean
          is_read?: boolean
          message?: string | null
          message_type?: string
          sender_type?: string
          voice_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inbox_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "inbox_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string
          metadata: Json | null
          type: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          metadata?: Json | null
          type?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          metadata?: Json | null
          type?: string | null
          user_id?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          metadata: Json | null
          name: string | null
          order_id: string | null
          product_id: string | null
          qty: number | null
          store_domain: string | null
          store_id: string | null
          store_name: string | null
          total: number | null
          unit_price: number | null
          variant_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          metadata?: Json | null
          name?: string | null
          order_id?: string | null
          product_id?: string | null
          qty?: number | null
          store_domain?: string | null
          store_id?: string | null
          store_name?: string | null
          total?: number | null
          unit_price?: number | null
          variant_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          metadata?: Json | null
          name?: string | null
          order_id?: string | null
          product_id?: string | null
          qty?: number | null
          store_domain?: string | null
          store_id?: string | null
          store_name?: string | null
          total?: number | null
          unit_price?: number | null
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_payments: {
        Row: {
          created_at: string
          delivery_discount: number
          delivery_fee: number
          final_amount_to_pay: number
          id: string
          order_id: string
          paid_amount: number
          payment_method: string | null
          payment_status: string
          payment_type: string
          product_total: number
          remaining_amount: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          delivery_discount?: number
          delivery_fee?: number
          final_amount_to_pay?: number
          id?: string
          order_id: string
          paid_amount?: number
          payment_method?: string | null
          payment_status?: string
          payment_type: string
          product_total?: number
          remaining_amount?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          delivery_discount?: number
          delivery_fee?: number
          final_amount_to_pay?: number
          id?: string
          order_id?: string
          paid_amount?: number
          payment_method?: string | null
          payment_status?: string
          payment_type?: string
          product_total?: number
          remaining_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          amount: number
          City: string | null
          created_at: string | null
          customer_email: string | null
          customer_mobile: string | null
          customer_name: string | null
          District: string | null
          "Full Address": string | null
          id: string
          metadata: Json | null
          order_number: string
          payment_id: string | null
          payment_status: string | null
          shipping: number | null
          status: string | null
          subtotal: number | null
          total: number | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          amount?: number
          City?: string | null
          created_at?: string | null
          customer_email?: string | null
          customer_mobile?: string | null
          customer_name?: string | null
          District?: string | null
          "Full Address"?: string | null
          id?: string
          metadata?: Json | null
          order_number?: string
          payment_id?: string | null
          payment_status?: string | null
          shipping?: number | null
          status?: string | null
          subtotal?: number | null
          total?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          amount?: number
          City?: string | null
          created_at?: string | null
          customer_email?: string | null
          customer_mobile?: string | null
          customer_name?: string | null
          District?: string | null
          "Full Address"?: string | null
          id?: string
          metadata?: Json | null
          order_number?: string
          payment_id?: string | null
          payment_status?: string | null
          shipping?: number | null
          status?: string | null
          subtotal?: number | null
          total?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      pages: {
        Row: {
          content: string
          created_at: string
          id: string
          is_active: boolean | null
          meta_description: string | null
          slug: string
          title: string
          updated_at: string
        }
        Insert: {
          content?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          meta_description?: string | null
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          meta_description?: string | null
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      payment_gateways: {
        Row: {
          account_name: string | null
          account_number: string | null
          account_type: string | null
          additional_info: Json | null
          created_at: string
          display_order: number | null
          id: string
          is_active: boolean | null
          name: string
          type: string
          updated_at: string
        }
        Insert: {
          account_name?: string | null
          account_number?: string | null
          account_type?: string | null
          additional_info?: Json | null
          created_at?: string
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          name: string
          type?: string
          updated_at?: string
        }
        Update: {
          account_name?: string | null
          account_number?: string | null
          account_type?: string | null
          additional_info?: Json | null
          created_at?: string
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          name?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      payment_proofs: {
        Row: {
          created_at: string
          id: string
          order_id: string
          payer_mobile_number: string
          payment_method: string
          screenshot_url: string | null
          transaction_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          payer_mobile_number: string
          payment_method: string
          screenshot_url?: string | null
          transaction_id: string
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          payer_mobile_number?: string
          payment_method?: string
          screenshot_url?: string | null
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_proofs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      product_images: {
        Row: {
          created_at: string
          id: string
          image_role: string
          image_type: string
          image_url: string
          product_id: string
          sort_order: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          image_role?: string
          image_type?: string
          image_url: string
          product_id: string
          sort_order?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          image_role?: string
          image_type?: string
          image_url?: string
          product_id?: string
          sort_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_views: {
        Row: {
          created_at: string
          id: string
          product_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      products: {
        Row: {
          attributes: NonNullable<Json>
          category: string | null
          category_id: string | null
          color_options: string | null
          created_at: string
          description: string | null
          discount_price: number | null
          featured: boolean | null
          id: string
          images: Json | null
          image_url: string | null
          is_active: boolean | null
          is_bestseller: boolean | null
          main_price: number | null
          name: string | null
          price: number | null
          size_options: string | null
          status: string | null
          stock: number | null
          subcategory_id: string | null
          metadata: NonNullable<Json>
          updated_at: string | null
        }
        Insert: {
          attributes?: NonNullable<Json>
          category?: string | null
          category_id?: string | null
          color_options?: string | null
          created_at?: string
          description?: string | null
          discount_price?: number | null
          featured?: boolean | null
          id?: string
          images?: Json | null
          image_url?: string | null
          is_active?: boolean | null
          is_bestseller?: boolean | null
          main_price?: number | null
          name?: string | null
          price?: number | null
          size_options?: string | null
          status?: string | null
          stock?: number | null
          subcategory_id?: string | null
          metadata?: NonNullable<Json>
          updated_at?: string | null
        }
        Update: {
          attributes?: NonNullable<Json>
          category?: string | null
          category_id?: string | null
          color_options?: string | null
          created_at?: string
          description?: string | null
          discount_price?: number | null
          featured?: boolean | null
          id?: string
          images?: Json | null
          image_url?: string | null
          is_active?: boolean | null
          is_bestseller?: boolean | null
          main_price?: number | null
          name?: string | null
          price?: number | null
          size_options?: string | null
          status?: string | null
          stock?: number | null
          subcategory_id?: string | null
          metadata?: NonNullable<Json>
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "subcategories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          address: string | null
          city: string | null
          country: string | null
          created_at: string
          display_name: string | null
          email: string | null
          id: string
          is_blocked: boolean | null
          name: string | null
          phone: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          address?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          is_blocked?: boolean | null
          name?: string | null
          phone?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          address?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          is_blocked?: boolean | null
          name?: string | null
          phone?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      promotions: {
        Row: {
          code: string | null
          created_at: string
          description: string | null
          discount_type: string
          discount_value: number
          end_date: string | null
          id: string
          is_active: boolean
          start_date: string | null
          title: string
          updated_at: string
        }
        Insert: {
          code?: string | null
          created_at?: string
          description?: string | null
          discount_type?: string
          discount_value?: number
          end_date?: string | null
          id?: string
          is_active?: boolean
          start_date?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          description?: string | null
          discount_type?: string
          discount_value?: number
          end_date?: string | null
          id?: string
          is_active?: boolean
          start_date?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          approved: boolean
          admin_reply: string | null
          admin_reply_at: string | null
          comment: string | null
          created_at: string
          customer_id: string | null
          customer_name: string
          id: string
          product_id: string | null
          rating: number
          status: string | null
          store_domain: string | null
          store_id: string
          store_name: string | null
          updated_at: string
        }
        Insert: {
          approved?: boolean
          admin_reply?: string | null
          admin_reply_at?: string | null
          comment?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name: string
          id?: string
          product_id?: string | null
          rating: number
          status?: string | null
          store_domain?: string | null
          store_id: string
          store_name?: string | null
          updated_at?: string
        }
        Update: {
          approved?: boolean
          admin_reply?: string | null
          admin_reply_at?: string | null
          comment?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          id?: string
          product_id?: string | null
          rating?: number
          status?: string | null
          store_domain?: string | null
          store_id?: string
          store_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          created_at: string
          id: string
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          created_at?: string
          id?: string
          key: string
          updated_at?: string
          value?: Json
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      social_links: {
        Row: {
          created_at: string
          display_order: number | null
          id: string
          is_active: boolean | null
          platform: string
          updated_at: string
          url: string | null
        }
        Insert: {
          created_at?: string
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          platform: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          created_at?: string
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          platform?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: []
      }
      store_settings: {
        Row: {
          branding: NonNullable<Json>
          store_id: string
          store_name: string | null
          updated_at: string
        }
        Insert: {
          branding?: NonNullable<Json>
          store_id: string
          store_name?: string | null
          updated_at?: string
        }
        Update: {
          branding?: NonNullable<Json>
          store_id?: string
          store_name?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      subcategories: {
        Row: {
          category_id: string
          created_at: string
          display_order: number | null
          id: string
          is_active: boolean | null
          name: string
          slug: string
          updated_at: string
        }
        Insert: {
          category_id: string
          created_at?: string
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subcategories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      subcategory_images: {
        Row: {
          created_at: string
          id: string
          image_type: string
          image_url: string
          subcategory_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          image_type?: string
          image_url: string
          subcategory_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_type?: string
          image_url?: string
          subcategory_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subcategory_images_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "subcategories"
            referencedColumns: ["id"]
          },
        ]
      }
      tracking_audit_logs: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          id: string
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          id?: string
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      users: {
        Row: {
          created_at: string
          email: string | null
          id: string
          password_hash: string | null
          role: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          password_hash?: string | null
          role?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          password_hash?: string | null
          role?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: never; Returns: boolean }
      is_manager: { Args: never; Returns: boolean }
      is_staff: { Args: never; Returns: boolean }
      manager_update_order_status: {
        Args: {
          _order_id: string
          _status: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "manager" | "staff" | "moderator" | "customer"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "manager", "moderator", "customer"],
    },
  },
} as const

import '@servicenow/sdk/global'

declare global {
    namespace Now {
        namespace Internal {
            interface Keys extends KeysRegistry {
                explicit: {
                    'aiux-acl|experience:cgsh-lux|read|allow_if|x_snc_code_graph_h.viewer': {
                        table: 'sys_security_acl'
                        id: '05855d4c3adf49919d6601043553c9f6'
                    }
                    'aiux-acl|x-snc-cgsh-lux-home-page|read|allow_if|x_snc_code_graph_h.viewer': {
                        table: 'sys_security_acl'
                        id: '30ac84b7423447a899526e71f3e0cbc8'
                    }
                    'aiux-acl|x-snc-cgsh-lux-new-request-page|read|allow_if|x_snc_code_graph_h.analyst': {
                        table: 'sys_security_acl'
                        id: '1bc621b70c1544ea9238ca836caa1017'
                    }
                    'aiux-acl|x-snc-cgsh-lux-request-page|read|allow_if|x_snc_code_graph_h.viewer': {
                        table: 'sys_security_acl'
                        id: '533cc0b5678f435da5ef7ba371b2e0f0'
                    }
                    'aiux-acl|x-snc-cgsh-lux-requests-page|read|allow_if|x_snc_code_graph_h.viewer': {
                        table: 'sys_security_acl'
                        id: '3391aeaa090a444d97bac0007e151e04'
                    }
                    'aiux-color-swatch|cgsh-lux': {
                        table: 'sys_aix_color_swatch'
                        id: 'b46eca22d0e14d42210b2b284350a83e'
                    }
                    'aiux-dependency|aiux-cgsh-score-ring.js': {
                        table: 'sys_aix_dependency'
                        id: 'ce1dfe4d2e07b69bf313425da58ea211'
                    }
                    'aiux-dependency|cgsh-api.js': {
                        table: 'sys_aix_dependency'
                        id: '7b38d03cd171d5bdef9751da6db0f6a2'
                    }
                    'aiux-dependency|cgsh-format.js': {
                        table: 'sys_aix_dependency'
                        id: '006ee911b371cb6ee3c1abd17dd2ed5d'
                    }
                    'aiux-experience-page-rel|x-snc-cgsh-lux-home-page': {
                        table: 'sys_aix_experience_page_rel'
                        id: '3526bcb86dbe7c6121be9ae06b829f19'
                    }
                    'aiux-experience-page-rel|x-snc-cgsh-lux-new-request-page': {
                        table: 'sys_aix_experience_page_rel'
                        id: '08d63c0bba0ff46e90ca79102591017d'
                    }
                    'aiux-experience-page-rel|x-snc-cgsh-lux-request-page': {
                        table: 'sys_aix_experience_page_rel'
                        id: '1c6257b230afbf89d3f5bc13896b5df0'
                    }
                    'aiux-experience-page-rel|x-snc-cgsh-lux-requests-page': {
                        table: 'sys_aix_experience_page_rel'
                        id: 'd14ecf427c260932ed456f5f5753a418'
                    }
                    'aiux-experience-prop|appHeadCss': {
                        table: 'sys_aix_experience_properties'
                        id: '58978e82d9d3ef76b32ef08dabba68d7'
                    }
                    'aiux-experience-prop|appPlatform': {
                        table: 'sys_aix_experience_properties'
                        id: 'd561c28d8da2b395374be2d4502ea62c'
                    }
                    'aiux-experience-prop|appTailwindCss': {
                        table: 'sys_aix_experience_properties'
                        id: 'ed6c8ff0f04d597f3c66c6b98f216ad5'
                    }
                    'aiux-experience|cgsh-lux': {
                        table: 'sys_aix_experience'
                        id: '7573bb2e8b8754f3d5b8eeb15042fce9'
                    }
                    'aiux-layout-widget|lifecycle': {
                        table: 'sys_aix_widget'
                        id: '5ff52a011cc6bd945a7c539d72149e1a'
                    }
                    'aiux-m2m-widget-dep|aiux-cgsh-analysis|aiux-cgsh-score-ring.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: 'a522016246bd921388a4d9931177a78e'
                    }
                    'aiux-m2m-widget-dep|aiux-cgsh-analysis|cgsh-api.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: '5223c699d92192722fdf61755c446929'
                    }
                    'aiux-m2m-widget-dep|aiux-cgsh-analysis|cgsh-format.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: '7c4a86cea9aedf1b724629e99aa41205'
                    }
                    'aiux-m2m-widget-dep|aiux-cgsh-health-overview|aiux-cgsh-score-ring.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: '2faab6f7561da114ed513255a580c228'
                    }
                    'aiux-m2m-widget-dep|aiux-cgsh-health-overview|cgsh-format.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: '088964f5af9f251f85f09d1b5d0744d2'
                    }
                    'aiux-m2m-widget-dep|aiux-cgsh-new-analysis|cgsh-api.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: '24a1fd1868874c0e055ee3237818badc'
                    }
                    'aiux-m2m-widget-dep|aiux-cgsh-new-analysis|cgsh-format.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: '9706da7683c34244418306e5c43ec4cc'
                    }
                    'aiux-m2m-widget-dep|aiux-cgsh-request-list|cgsh-format.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: '630e8096e0fb450d81d9d70a936ca182'
                    }
                    'aiux-page-widget|x-snc-cgsh-lux-home-page': {
                        table: 'sys_aix_widget'
                        id: 'd7a70d612c8b6efdf085689c85a11b8b'
                    }
                    'aiux-page-widget|x-snc-cgsh-lux-new-request-page': {
                        table: 'sys_aix_widget'
                        id: 'c4c64c46402135f200bdfebd111c4e3c'
                    }
                    'aiux-page-widget|x-snc-cgsh-lux-request-page': {
                        table: 'sys_aix_widget'
                        id: '87f9eb828a708e27b80e44807901dbfc'
                    }
                    'aiux-page-widget|x-snc-cgsh-lux-requests-page': {
                        table: 'sys_aix_widget'
                        id: 'f6b31dde7e3d7c6a06a9538f03ac39b7'
                    }
                    'aiux-page|x-snc-cgsh-lux-home-page': {
                        table: 'sys_aix_page'
                        id: '7739471cf1e57dfd2c183af0fc8afd3a'
                    }
                    'aiux-page|x-snc-cgsh-lux-new-request-page': {
                        table: 'sys_aix_page'
                        id: '416acbfc00908e9dd19622c70d05fc20'
                    }
                    'aiux-page|x-snc-cgsh-lux-request-page': {
                        table: 'sys_aix_page'
                        id: '6493be288eab23e100ede3268ccbc068'
                    }
                    'aiux-page|x-snc-cgsh-lux-requests-page': {
                        table: 'sys_aix_page'
                        id: 'd33ca1e50a9426a36e64b08772693722'
                    }
                    'aiux-project|x_snc_cgsh_lux_cgsh_lux': {
                        table: 'sys_aix_project'
                        id: '1e16e43aa55d1742805d4b51c2abace2'
                    }
                    'aiux-theme|cgsh-lux': {
                        table: 'sys_aix_theme'
                        id: '2f0e211b852dd28bfb65cf13b1b63029'
                    }
                    'aiux-widget|aiux-cgsh-analysis': {
                        table: 'sys_aix_widget'
                        id: 'bd53369aa9cc6d8d92d3f534ae699111'
                    }
                    'aiux-widget|aiux-cgsh-health-overview': {
                        table: 'sys_aix_widget'
                        id: '148896bab57915b9342603e00104435c'
                    }
                    'aiux-widget|aiux-cgsh-new-analysis': {
                        table: 'sys_aix_widget'
                        id: '6af6dac72927b8603786263d233c4e33'
                    }
                    'aiux-widget|aiux-cgsh-request-list': {
                        table: 'sys_aix_widget'
                        id: '01c80981e55e476c3ecfe8eff7d296ce'
                    }
                    'aiux-widget|aiux-studio-preview': {
                        table: 'sys_aix_widget'
                        id: 'b836f4edf21903113b0be32580f0123f'
                    }
                    bom_json: {
                        table: 'sys_module'
                        id: '556854143de84301b389115616fbc2ef'
                    }
                    package_json: {
                        table: 'sys_module'
                        id: '847c4298d8c6424f8aabc043a7332806'
                    }
                    'sys-analytics-app|cgsh-lux': {
                        table: 'sys_analytics_app'
                        id: '174404f4d6fda03a835060248168fd84'
                    }
                }
                composite: [
                    {
                        table: 'sys_security_acl_role'
                        id: '0b5ea070dfbf443fa9b9cacf4dc7ecfd'
                        key: {
                            sys_security_acl: '05855d4c3adf49919d6601043553c9f6'
                            sys_user_role: {
                                id: '7508f4b830da46f1b66356f8fd7cd47d'
                                key: {
                                    name: 'x_snc_code_graph_h.viewer'
                                }
                            }
                        }
                    },
                    {
                        table: 'sys_security_acl_role'
                        id: '2d87c74b58454b4bb9ba3f3eb0e6e1b9'
                        key: {
                            sys_security_acl: '3391aeaa090a444d97bac0007e151e04'
                            sys_user_role: {
                                id: '7508f4b830da46f1b66356f8fd7cd47d'
                                key: {
                                    name: 'x_snc_code_graph_h.viewer'
                                }
                            }
                        }
                    },
                    {
                        table: 'sn_glider_source_artifact_m2m'
                        id: '57accd101ffd46bfb781660affc10179'
                        key: {
                            application_file: '1e16e43aa55d1742805d4b51c2abace2'
                            source_artifact: 'caa66412991b4f1da3714f980bff6b4a'
                        }
                    },
                    {
                        table: 'sys_security_acl_role'
                        id: '74936e9f98c148218b361897fe76431a'
                        key: {
                            sys_security_acl: '1bc621b70c1544ea9238ca836caa1017'
                            sys_user_role: {
                                id: '8b68c89696114f35baeaa46a5e9b1705'
                                key: {
                                    name: 'x_snc_code_graph_h.analyst'
                                }
                            }
                        }
                    },
                    {
                        table: 'sys_security_acl_role'
                        id: '76a03f68355a4544a45b1dd2d3955a5d'
                        key: {
                            sys_security_acl: '30ac84b7423447a899526e71f3e0cbc8'
                            sys_user_role: {
                                id: '7508f4b830da46f1b66356f8fd7cd47d'
                                key: {
                                    name: 'x_snc_code_graph_h.viewer'
                                }
                            }
                        }
                    },
                    {
                        table: 'sys_security_acl_role'
                        id: 'c7cd695cea194896a09a19eaafde84bf'
                        key: {
                            sys_security_acl: '533cc0b5678f435da5ef7ba371b2e0f0'
                            sys_user_role: {
                                id: '7508f4b830da46f1b66356f8fd7cd47d'
                                key: {
                                    name: 'x_snc_code_graph_h.viewer'
                                }
                            }
                        }
                    },
                    {
                        table: 'sn_glider_source_artifact'
                        id: 'caa66412991b4f1da3714f980bff6b4a'
                        key: {
                            name: 'aiux-source 1e16e43aa55d1742805d4b51c2abace2'
                        }
                    },
                ]
            }
        }
    }
}
